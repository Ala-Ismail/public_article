# The Embedded Software Mind Trap in FPGA Design

An excellent embedded software engineer can make a poor FPGA designer. Years of experience scheduling work on a processor can make it feel natural to schedule an FPGA the same way. That habit can produce a circuit that gets every calculation right in a one-sample test and drops data as soon as it runs at the required rate. FPGA design starts by deciding what hardware exists, what can run on the same cycle, and where sharing a resource is worth the wait.

You have four sensor channels. Each one needs the same arithmetic on every sample. In firmware, a natural first sketch is a loop that visits each channel. You might then consider DMA, SIMD, or multiple cores to keep up. When you move that design to an FPGA, the loop still describes the calculation, but it leaves the central architecture decision open. Will four circuits work at once, will one circuit take turns, or will you build something in between?

Embedded experience gives you a good starting point. Think of how a timer can trigger an ADC while DMA moves a previous result and the CPU runs a control task. Those blocks already operate concurrently. In FPGA design, you get to decide what additional blocks exist, how they connect, and what each can do on a given clock cycle.

## The trap of skipping RTL

You can spend years writing firmware and drivers for embedded systems, working with register maps, interrupts, and DMA while relying on hardware specifications for peripheral behaviour. When you start designing the FPGA logic behind those interfaces, you need to understand its behaviour at the register-transfer level (RTL). That is where you can see what runs concurrently, what shares a resource, and which clock edge makes an event visible.

An FPGA engineer familiar with basic C can often read a firmware loop and follow the intended calculation on the first pass. For an embedded engineer learning RTL, the syntax may look just as familiar while the execution model is new. A C loop describes a sequence of operations for the processor. A loop in synthesizable RTL can describe several pieces of logic active in the same cycle. Learn to read the hardware implied by the code. Identify the registers, trace the combinational paths, and predict which values change together at the next clock edge.

Consider a driver that acknowledges a completion interrupt by writing one to clear a status bit. What happens if a new completion arrives on the same clock edge as the clear? If the RTL gives the clear priority and the bit is the only record of the event, software can miss the new completion. If the RTL gives the new completion priority, the bit stays set. A single status bit still cannot count multiple completions, so a completion counter or queue may be needed. If the interface contract leaves this case open, trace the logic and test the two events on the same edge.

Start by reading one small block closely enough to answer four questions. What state does it hold? Which edge updates that state? What happens when two events arrive together? What continues to run when an interface stalls? Draw the registers and predict a few cycles, then compare your prediction with a simulation waveform. The same habit applies when the RTL comes from an FPGA colleague, an IP generator, or a high-level synthesis tool. Where the implementation is unavailable, use the documented timing contract and check the behaviour at the boundary.

## Read RTL as a circuit that persists

A firmware function runs when something calls it. A module in synthesizable RTL describes logic that exists after configuration. Two instantiated modules can each accept work on the same clock edge. Registers capture their next values on the active edge, subject to their enables and resets. Between edges, combinational logic computes from its inputs and the current register values.

### Concurrent and sequential statements

In SystemVerilog, module-level `assign` statements and separate `always` blocks are concurrent. Each responds to its own inputs or triggering events. Inside a `begin`/`end` block, procedural statements execute in source order when the block runs. The type of assignment determines when its destination changes. Source order alone never schedules a new clock edge.

Consider this SystemVerilog datapath. Reset and validity are omitted to show the data movement.

```systemverilog
always_ff @(posedge clk) begin
    stage_a <= input_sample;
    stage_b <= stage_a;
end

assign over_limit = stage_b > threshold;
```

At the rising edge, the block evaluates the two right-hand sides in order. Both assignments use `<=`, which schedules their updates for later in the same simulation time step. If `stage_a` holds 7 and `input_sample` is 11 just before the edge, `stage_a` takes 11 and `stage_b` takes 7. In hardware, the two registers capture their inputs on the same edge. The concurrent `assign` describes a comparator that responds whenever `stage_b` or `threshold` changes. Its dependency on `stage_b` determines when the new comparison becomes available. If the input can contain gaps, the design also needs a way to indicate which captured values are valid.

A finite, statically bounded loop in synthesizable RTL can describe logic for all iterations within the same cycle. Whether it produces independent lanes or a chain of dependent operations comes from the expressions and data dependencies. To process one channel per cycle with shared arithmetic, describe the registers, channel index, and control that steer the data across successive edges. With high-level synthesis, inspect the generated schedule and resource reports to see how the tool implemented that choice.

## Four channels on one core and on an FPGA

Suppose four ADC samples are available together and each channel needs its own threshold result. A bare-metal implementation on a single-core microcontroller might read the samples into an array and process them with a scalar loop.

```c
for (unsigned ch = 0; ch < 4; ++ch) {
    int32_t adjusted = (int32_t)sample[ch] * gain[ch] + offset[ch];
    over_limit[ch] = adjusted > threshold[ch];
}
```

Assume the arithmetic fits in `int32_t` and the loop runs as scalar code. The loop visits channels 0, 1, 2, and 3 in order on the same core. A timer and DMA can capture the next group while the CPU works on this one. The channel calculations in this example still share the core's execution resources.

On the FPGA, give each channel its own multiply, add, and compare stages, with a register after each stage. With all four samples captured together at edge 0 and no stalls, the four lanes follow this schedule.

| Clock interval | Channel 0 lane | Channel 1 lane | Channel 2 lane | Channel 3 lane |
| --- | --- | --- | --- | --- |
| Edge 0 to 1 | Multiply | Multiply | Multiply | Multiply |
| Edge 1 to 2 | Add | Add | Add | Add |
| Edge 2 to 3 | Compare | Compare | Compare | Compare |

All four threshold results are registered on edge 3. Each channel still has a data dependency. Its add uses its multiply result, and its comparison uses its add result. The four channels are independent, so their lanes can advance together. If another group arrives on edge 1, all four multiply stages can start that group while all four add stages work on the first group, provided the input can supply the samples and the output can accept the results.

## Work out how much parallelism you need

Suppose all four channels deliver one 16-bit sample together every 40 ns. Each sample needs a multiply, an add, and a comparison against a threshold. Assume a 100 MHz FPGA clock, so one cycle lasts 10 ns. The design has to accept four samples every four cycles, or 100 million samples per second in aggregate. If the input presents a complete group on one edge, the design must accept the whole group on that edge, either into four lanes or into storage that feeds fewer lanes.

| Architecture | Capacity at 100 MHz | What happens to a group |
| --- | ---: | --- |
| One shared lane taking three cycles per sample | About 33 million samples/s | The queue grows under sustained input |
| One pipelined lane accepting one sample per cycle | 100 million samples/s | The group is captured and fed into the lane over four cycles |
| Four pipelined lanes, each accepting one sample per cycle | 400 million samples/s | All four samples enter their lanes on the same edge |

These are illustrative capacities. They assume the stated clock is achievable and the datapath can run without stalls. The shared pipeline meets the input rate exactly, so a stall that interrupts it creates a backlog it has no spare processing capacity to drain while input continues at that rate. Four lanes consume more arithmetic resources and can give all four channels the same processing latency. If all results must be delivered together, a shared lane also needs storage to collect and align them.

A direct translation of the firmware loop might use one state machine that accepts a sample, steps through multiply, add, and compare, then returns to the state that accepts the next sample. At three cycles per sample, a group occupies that circuit for twelve cycles, and a new group arrives every four. A testbench that waits for each result before sending the next sample hides the overload. Drive groups every four cycles and check that each group is accepted and all four results arrive by their deadlines. The result tells you whether the state machine's schedule fits the job.

### Watch a pipeline fill

Consider the shared lane with a register after each of its three operations. A sample is accepted on the edge that begins its first interval. The result is registered on the edge that ends its third interval. Assume the lane has no stalls.

| Clock interval | Multiply | Add | Compare | Result registered at end of interval |
| --- | --- | --- | --- | --- |
| Edge 0 to 1 | A | | | |
| Edge 1 to 2 | B | A | | |
| Edge 2 to 3 | C | B | A | A at edge 3 |
| Edge 3 to 4 | D | C | B | B at edge 4 |
| Edge 4 to 5 | Next group's first sample | D | C | C at edge 5 |

At edge 3, A finishes while B and C advance through earlier stages. Each sample spends three cycles, or 30 ns, inside the lane. Once the pipeline fills, it completes one sample every 10 ns. That one-cycle spacing between accepted samples is the **initiation interval**. D was captured with A at edge 0, enters the lane at edge 3, and completes at edge 6. Its latency from group capture to result is therefore 60 ns, including the wait for the shared lane.

There are two kinds of parallel work here. Pipelining overlaps different operations on different samples. Replicating lanes performs the same operations on multiple samples at once. You can combine them, and the choice depends on the required input rate, output timing, and resources.

## Follow the data through every shared resource

Four lanes can only work on four samples together if the surrounding circuit can supply them. If the samples sit in a memory interface that returns one 16-bit word per cycle, that interface can feed one sample per cycle. To fetch a group in one cycle, you could pack its four samples into a 64-bit word or put the channels in separate banks. Check the write path as well, particularly if acquisition and processing access the same storage concurrently.

In this example, the raw input rate is 200 MB/s before timestamps, framing, or other metadata. Whether that traffic reaches the CPU depends on what the FPGA sends downstream. If the output is a continuous stream, its consumer needs sufficient sustained bandwidth. A FIFO can absorb a bounded burst or pause. Size it from the worst expected gap between arrivals and departures, then define what happens when it fills. If the sensor has to keep producing, backpressure can stop internal transfers but cannot stop the sensor. The design needs a defined way to handle and report data loss if storage runs out.

Keep metadata on the same journey as the sample. If the result carries a channel ID or timestamp, advance it with the data, including during stalls. For a synchronous ready/valid interface, a transfer occurs on an edge with both signals asserted. The producer holds the pending data and its metadata stable while valid is asserted and ready is low. If the path crosses into an unrelated clock domain, use an appropriate crossing mechanism such as an asynchronous FIFO for a stream.

## Check the circuit you actually built

Cycle counts give you latency in clock cycles. The implementation has to fit the device and meet timing at the chosen clock rate before those counts translate into the expected nanoseconds. Adding a pipeline register can shorten a critical combinational path, while duplicating a lane can increase resource use, fan-out, and routing pressure. Check the implemented design's resource use and post-route timing with the intended constraints.

You can reuse a software reference model to check the arithmetic. Match the specified widths, signedness, rounding, and overflow behaviour. Then check the behaviour that a numerical comparison alone leaves open. Drive adjacent sample groups with distinct values and verify each result's channel and output cycle. Introduce gaps and any supported stalls. Exercise reset while samples are in flight and check the specified behaviour for pending data. Trace a deadline from the physical input event to the point where the consumer can actually use the result, including any buffering and bus transfers along the way.

## A pre-RTL review you can use

- Draw the registers, arithmetic lanes, memories, and interfaces. Mark which resources are dedicated and which take turns.
- Sketch consecutive clock cycles. Mark which sample each stage holds and where its valid bit and metadata go.
- Calculate the offered input rate, acceptance rate, and end-to-end latency. Include simultaneous arrivals and the longest supported downstream pause.
- Count the memory reads and writes needed in the same cycle. Check them against the ports and widths available to the design.
- Keep the firmware reference calculation for functional checks. Use cycle-level tests and implementation reports to check the hardware assumptions.

Before translating the next firmware loop, sketch what happens when the next group arrives while the current group is still in flight. The registers and resources needed to make both groups progress are the beginning of your FPGA architecture.
