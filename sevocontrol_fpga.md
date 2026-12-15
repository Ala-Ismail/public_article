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

## Choosing an implementation

| Design constraint | Preferred starting point |
| --- | --- |
| Tight deadline or many synchronized axes | Dedicated RTL with parallel or scheduled arithmetic |
| Frequent changes to the control law and ample worst-case timing margin | Soft RISC-V with hardware-timed input and output |
| Limited FPGA resources | Compare synthesis reports for the complete designs, including processor memory and DSP blocks |
| Existing soft core handling supervision | Reuse it if the control task meets its deadline under maximum load |

A hybrid design can keep the position calculation in RTL while RISC-V generates trajectories, updates parameters and records diagnostics. Apply parameter changes atomically at a sample boundary so an axis never uses a mixture of old and new gains.

## Verify the decision

- Replay identical encoder and target traces through a numerical reference model, RTL simulation and firmware. Compare commands at the update edge, including negative errors, wraparound and saturation.
- Measure the time from capture to the final command commit under maximum load. Check the RTL timing report and bound firmware execution time across all relevant paths.
- Force a missed deadline and stale encoder data. Verify that hardware flags the fault and invokes the drive's defined fault response.
- Validate tracking error, overshoot and settling time with a plant model that includes the actual sample and update delay. A fast calculation alone does not establish closed-loop stability.
