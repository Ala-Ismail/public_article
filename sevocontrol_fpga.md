# Servo position control on an FPGA

A servo drive needs a new velocity command at a precise instant. Should dedicated FPGA logic calculate it, or should a soft RISC-V core run the position controller in firmware?

Start with the time from sampling the encoder to applying the command. A processor can finish well within the position loop period and still miss the instant when the velocity loop reads its input.

## Define the same job for both designs

Consider a cascaded servo with an outer position loop and faster inner velocity and current loops. The position loop produces a velocity reference. The inner loops handle motor torque and power conversion.

```text
Position target ──► (+) ──► Position controller ──► Velocity limit ──► Inner loops ──► Motor
                     − ▲                                                               │
                       └────────────────── Encoder position ◄──────────────────────────┘
```

For a first comparison, use proportional feedback with optional velocity feedforward from the trajectory generator.

```text
error     = target_position - measured_position
v_request = Kp * error + v_feedforward
v_command = clamp(v_request, -v_max, v_max)
```

With position in encoder counts and velocity in counts per second, Kp has units of inverse seconds. Set feedforward to zero when only a position target is available. For example, a 200-count error and a gain of 30 per second request 6,000 counts/s. A limit of 5,000 counts/s clips the command to 5,000 counts/s.

Use the same sample instant, gain, rounding rule and limits in both implementations. For a continuous rotary axis, decide whether the target specifies the shortest path around one revolution or an absolute multi-turn position. The two interpretations can command opposite directions near zero.

## Option 1 — Dedicated logic in RTL

~~~mermaid
flowchart LR
    A[Encoder decoder] --> B[Snapshot]
    T[Trajectory] --> B
    B --> C[Subtract] --> D[Multiply by Kp] --> E[Add and limit]
    B -->|Feedforward| E
    E --> F[Command registers] --> G[Velocity loop]
    H[Timer] --> B
    H -->|Update| F
~~~

Implement each operation as a hardware stage. A sample pulse captures the encoder count and the corresponding trajectory point together.

| Stage | Hardware operation |
| --- | --- |
| Capture | Latch position, target, feedforward and active gain |
| Subtract | Form a signed error with an extra bit to prevent overflow |
| Multiply | Use a DSP block or fabric multiplier for the fixed-point gain |
| Add and limit | Align binary points, add feedforward, round and saturate before narrowing |
| Publish | Write the command to a holding register and assert a valid signal |

Carry the sample identifier through the pipeline alongside the data. The velocity loop transfers the completed command into its active register on the designated update edge.

Once timing closes, a pipeline without stalls has a fixed latency in clock cycles. For several axes, duplicate the pipeline or share a multiplier on a fixed schedule. With shared arithmetic, check when the **last** axis finishes. All axes must be ready before a synchronized update.

Gains and limits can remain programmable through registers. Changing the arithmetic structure or adding a filter usually requires a new FPGA build.

## Option 2 — A soft RISC-V controller

~~~mermaid
flowchart LR
    A[Encoder decoder] --> B[Snapshot]
    T[Trajectory] --> B
    B --> C[Register bus]
    C <--> D[RISC-V core]
    D <--> M[Local RAM]
    D <--> P[Multiplier]
    C --> F[Command registers] --> G[Velocity loop]
    H[Timer] --> B
    H -->|Interrupt| D
    H -->|Update| F
~~~

Instantiate a RISC-V processor in the FPGA fabric. Keep encoder decoding, synchronous sampling and command timing in hardware. Expose captured inputs and pending outputs as memory-mapped registers.

On each sample interrupt, firmware performs the following work.

1. Read the sample identifier and the latched inputs for each axis.
2. Compute the position error, apply the gain and feedforward, and limit the result.
3. Write each pending velocity command.
4. Commit the complete set with its sample identifier before the update edge.

Hardware accepts only a complete set for the expected sample. This prevents a late interrupt from mixing commands from different periods.

A core with a hardware multiplier and local instruction and data memory makes execution time easier to bound. Include interrupt entry, register accesses, bus contention and higher-priority interrupts in the timing analysis. Check the generated instructions for expensive software arithmetic, especially when using wide fixed-point products on a 32-bit core.

Firmware makes it easier to experiment with filters, gain scheduling and compensation for friction. Each change still needs a timing check.

## Worked example — Four synchronized axes

Assume a 100 MHz clock, a 1 kHz position loop and a 10 kHz velocity loop. The encoder snapshot occurs on a velocity tick. The new command must take effect on the **next** velocity tick.

| Timing quantity | Available time | Clock cycles |
| --- | ---: | ---: |
| Position period | 1 ms | 100,000 |
| Snapshot to next velocity tick | 100 µs | 10,000 |
| Computation budget after reserving 20 µs for margin | 80 µs | 8,000 |

If firmware spends 800 cycles on shared overhead, it has (8,000 − 800) / 4 = **1,800 cycles per axis** with an equal allocation. A worst-case cost of 2,400 cycles per axis would take 10,400 cycles in total and miss the update edge. These are illustrative budgets, not measured processor results.

For comparison, a shared RTL pipeline with five cycles of latency that accepts one axis per cycle would deliver the fourth result eight cycles after accepting the first. This assumes all inputs are already available and the output can accept one result per cycle.

If both designs meet the same update edge, the motor sees the same scheduled delay. Finishing earlier gives the RTL design more timing margin. Reducing the actual control delay requires an earlier handoff to the inner loop.

## Estimated logic element count

These are **pre-synthesis planning estimates** for an Intel Cyclone IV FPGA. One logic element (LE) contains a four-input lookup table and a register. The ranges allow for differences in register packing and control logic. They are engineering estimates without a Quartus build. Other FPGA families use different resource units.

Assume 32-bit position and velocity, a 33-bit signed error, a 16-bit fixed-point gain and a quadrature encoder per axis. The budget starts at the encoder pins and trajectory inputs and ends at the velocity command. It excludes trajectory generation, inner loops, PWM and debug interfaces.

### Block budget

| Hardware block | Copies | Estimated LEs per copy |
| --- | --- | ---: |
| Encoder synchronizer, quadrature decoder and counter | Per axis | 50–90 |
| Position, target, feedforward and parameter registers | Per axis | 150–220 |
| Pending and active command registers, valid flag | Per axis | 70–110 |
| Sample timer, update logic and deadline check | Once | 60–120 |
| **RTL only** | | |
| Error subtractor and pipeline registers | Per pipeline | 35–70 |
| Partial product addition and scaling | Per pipeline | 40–90 |
| Feedforward adder, rounding and saturation | Per pipeline | 100–200 |
| Pipeline control and sample tags | Per pipeline | 25–50 |
| Axis selector, sequencer and result routing | Only for four axes sharing one pipeline | 150–300 |
| **RISC-V only** | | |
| Small RV32I core with register file and interrupt support | Once | 1,000–2,000 |
| Hardware multiply extension and result selection | Once | 100–250 |
| Local memory interface, address decoding and register bus | Once | 150–300 |
| Additional read multiplexing and write selection | Per axis | 40–80 |

### Total estimated resources

| Implementation | Estimated LEs | 18 × 18 embedded multipliers | Local program and data RAM |
| --- | ---: | ---: | ---: |
| One axis, dedicated RTL | 530–1,010 | 2 | None |
| One axis, RISC-V | 1,620–3,080 | 4 | 16 KiB |
| Four axes, four RTL pipelines | 1,940–3,680 | 8 | None |
| Four axes, one shared RTL pipeline | 1,490–2,500 | 2 | None |
| Four axes, one RISC-V core | 2,550–4,580 | 4 | 16 KiB |

The shared blocks consume 270–420 LEs per axis plus 60–120 LEs for timing. Each RTL pipeline adds 200–410 LEs. For example, the low estimate for four axes sharing one pipeline is 4 × 270 + 60 + 200 + 150 = **1,490 LEs**.

The RTL estimate splits a 33 × 16 multiply across two embedded multipliers. The processor estimate assumes a parallel 32 × 32 multiplier, no cache or divider, and 8 KiB each for code and data. A 32-bit-wide RAM configuration using 256 × 32 words per M9K requires 16 M9K blocks for those memories. Firmware must handle the extra error bit explicitly. If the design already has a suitable CPU and spare memory, count only the additional peripherals and any required upgrades.

For the four-axis timing example, a shared RTL pipeline is a good starting point when multipliers are scarce. To refine the budget, compile each variant for the same part and clock constraint, then compare Quartus Fitter resource usage by entity, embedded multiplier usage, memory blocks and timing slack.

## Evaluating soft RISC-V cores

**Prototype VexRiscv first** if the position loop runs in firmware. Its configurable multiplier and separate instruction and data buses suit the two local RAM banks in this example. Use simple uncached buses, machine-mode interrupts and the hardware multiplier. Keep the sample timer and the four-axis commit register in RTL.

| Core and configuration | Why choose it | What to check on Cyclone IV |
| --- | --- | --- |
| [VexRiscv](https://github.com/SpinalHDL/VexRiscv#mulplugin) with `IBusSimplePlugin`, `DBusSimplePlugin`, `CsrPlugin` and `MulPlugin` | Separate instruction and data paths can overlap fetches with data accesses. The multiplier supports both halves of a 32-bit product. | Generate Verilog with SpinalHDL and save the configuration. Check how Quartus maps the partial products and whether the accumulation path meets 100 MHz. |
| [PicoRV32](https://github.com/YosysHQ/picorv32#custom-instructions-for-irq-handling) with `ENABLE_IRQ` and `ENABLE_FAST_MUL` | A compact Verilog candidate when LE use is the main constraint. Compare the iterative multiplier if embedded multipliers are scarce. | Its native interface shares instruction and data traffic. Include the custom interrupt wrapper and all memory stalls in the cycle count. |
| [NEORV32](https://github.com/stnolting/neorv32) with Zmmul and internal instruction and data memories | A VHDL system with integrated memories, interrupt support and a software framework. Zmmul supplies multiplication without a hardware divider. | Disable unused peripherals, check the selected Quartus version's VHDL support and include the servo register interface in the build. |

### What determines the winner?

The simple control law needs only four gain products per update. Even an extra 40 cycles per product would cost just 160 cycles, or 2% of the 8,000-cycle budget, **if each product took one multiply**. The actual error is 33 bits wide. A 32-bit multiply can lose the sign of a large error before the command reaches the limiter.

For the reference implementation, widen both positions to signed 64-bit values before subtraction and keep the product in 64 bits. Inspect the compiled code for high-word multiplies and library calls. Test both extreme position differences and confirm that the limited velocity has the correct sign.

1. Build the same four-axis routine for each core with matching ISA flags. Include interrupt entry, context save, register reads and the final commit. Verify that code fits in 8 KiB and data plus stack fit in 8 KiB.
2. Count cycles in hardware from the snapshot pulse to acceptance of the final commit. Exercise maximum bus contention, saturation and interrupt blocking. Use the longest feasible execution path and bounded wait states to establish the deadline margin.
3. Compare the complete Quartus builds on the same device. Record LEs, M9Ks, embedded multipliers and timing slack. The earlier LE ranges describe a generic system. No individual core has been synthesized or timed for this comparison.

At 100 MHz the limit is 8,000 cycles. If a core can only run at 75 MHz, the same 80 µs allowance gives 6,000 cycles. With 800 cycles of shared overhead, that leaves **1,300 cycles per axis**. Select the smallest implementation that meets the deadline and memory limits with the required margin.

## Decision matrix for four synchronized axes

**Start with one shared RTL pipeline** for the fixed proportional controller in this example. It uses two embedded multipliers, has the lowest estimated LE count and can process all four axes well within the timing budget under the stated pipeline assumptions.

First eliminate any design that cannot fit the target device or commit all four commands within 8,000 cycles at 100 MHz. The illustrative firmware path taking 10,400 cycles fails this test. Keep RISC-V as a candidate only if a revised implementation meets the budget under worst-case load.

The matrix assumes a new design with no existing processor. Scores run from 1 (least favorable) to 5 (most favorable). The weights reflect an example project that values timing margin and FPGA resources. Multiply each score by its percentage weight and sum the results.

| Criterion | Weight | Parallel RTL | Shared RTL | Soft RISC-V |
| --- | ---: | ---: | ---: | ---: |
| Timing margin and ease of bounding latency | 30% | 5 | 5 | 2 |
| Low LE usage | 25% | 3 | 5 | 2 |
| Low embedded multiplier usage | 15% | 1 | 5 | 3 |
| Low block RAM usage | 10% | 5 | 5 | 2 |
| Ease of changing the control algorithm | 20% | 2 | 2 | 5 |
| **Weighted score out of 5** | **100%** | **3.40** | **4.40** | **2.75** |

Both RTL options earn the same timing score because they comfortably meet the same scheduled update edge. Parallel RTL becomes attractive if a tighter deadline leaves too few cycles to process every axis sequentially. RISC-V makes algorithm changes easier. All three options support gain changes through registers.

### When the choice changes

If firmware updates dominate the project, raise the algorithm-change weight to 60% and assign 10% to each other criterion. RISC-V then scores **3.90**, shared RTL **3.20** and parallel RTL **2.60**. The timing and device limits still apply. Replace these illustrative ratings with measurements before selecting the final architecture.

| Design constraint | Preferred starting point |
| --- | --- |
| Tight deadline or many synchronized axes | Dedicated RTL with parallel or scheduled arithmetic |
| Frequent changes to the control law and ample worst-case timing margin | Soft RISC-V with hardware-timed input and output |
| Limited FPGA resources | Compare synthesis reports for the complete designs, including processor memory and DSP blocks |
| Existing soft core handling supervision | Reuse it if the control task meets its deadline under maximum load |

A hybrid design can keep the position calculation in RTL while RISC-V generates trajectories, updates parameters and records diagnostics. Apply parameter changes atomically at a sample boundary so an axis never uses a mixture of old and new gains.

## FPGA recommendation

**Choose the Cyclone IV E EP4CE10 for a four-axis position-loop prototype.** It provides room to try either the shared RTL pipeline or a soft RISC-V system on the same device, one build at a time. This comparison stays within Cyclone IV E because the LE estimates above use that family’s architecture.

| Device | Available LEs | M9K blocks | 18 × 18 multipliers | Shared RTL | Parallel RTL | Soft RISC-V |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EP4CE6 | 6,272 | 30 | 15 | 40% | 59% | 73% |
| **EP4CE10** | **10,320** | **46** | **23** | **24%** | **36%** | **44%** |
| EP4CE22 | 22,320 | 66 | 66 | 11% | 16% | 21% |

The last three columns show estimated LE utilization using the upper end of each four-axis budget (2,500, 3,680 and 4,580 LEs respectively). Device capacities come from the *Cyclone IV Device Handbook*, Volume 1, “Cyclone IV Device Family Overview,” Cyclone IV E device resources table. Utilization figures are projections pending a Quartus build.

- **EP4CE6** is a good candidate for shared RTL when the inner loops run elsewhere. Even the generic RISC-V estimate fits on paper, although it leaves only 1,692 LEs for additional logic at the high end.
- **EP4CE10** leaves 5,740 LEs, 30 M9K blocks and 19 multipliers after the estimated RISC-V system with 16 KiB of local memory. Use that margin to accommodate the actual core configuration, communications and debugging.
- **EP4CE22** is worth evaluating if the FPGA will also run velocity and current loops. Its 66 multipliers give more room for parallel filters and control arithmetic. Budget those functions separately before committing to the device.

Before selecting a package and speed grade, map all encoder, drive and communication signals to compatible I/O banks. Four quadrature encoders alone need eight A/B inputs, or twelve inputs with individual index signals. Fit the complete design with the intended pin assignments and verify 100 MHz timing across the required operating conditions.

## Verify the decision

- Replay identical encoder and target traces through a numerical reference model, RTL simulation and firmware. Compare commands at the update edge, including negative errors, wraparound and saturation.
- Measure the time from capture to the final command commit under maximum load. Check the RTL timing report and bound firmware execution time across all relevant paths.
- Force a missed deadline and stale encoder data. Verify that hardware flags the fault and invokes the drive's defined fault response.
- Validate tracking error, overshoot and settling time with a plant model that includes the actual sample and update delay. A fast calculation alone does not establish closed-loop stability.
