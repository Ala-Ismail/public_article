# Public Articles

Articles on engineering, design workflows, and collaboration with AI agents.

## Articles

### [The Embedded Software Mind Trap in FPGA Design](Embedded_mind_trap.md)

A guide for embedded software engineers learning to read RTL, reason about
parallel hardware, and verify throughput and timing. The illustrated companion
site in `website/` includes an interactive four-channel timing example.

### [How AI Agents Partner with FPGA Designers](AI_Agents_and_the_FPGA_Design_Workflow.md)

A collaborative FPGA development workflow covering requirements, architecture,
RTL development, verification, synthesis, and timing-driven iteration. The article
uses a resilient data acquisition system as a running example and discusses shell,
vendor tool, and simulation interfaces for repeatable, reviewable work.

### [Embedded and FPGA Engineers: How They Complement One Another](Embedded_and_FPGA_Engineers_Complementing_One_Another.md)

How embedded software and FPGA engineers combine their expertise in system
partitioning, interface design, data movement, verification, and debugging. A
continuous data acquisition example illustrates the shared decisions that make
hardware and software work reliably together.
The article also shows how an AI agent can coordinate interface contracts,
offloading proposals, verification, and debugging across both disciplines.
The companion site's Working Together guide follows the acquisition example
from partitioning through DMA ownership and debugging.

### [One System, One Engineering Loop: AI Agents Across FPGA and Embedded Development](Agent_Unifying_FPGA_and_Embedded_Development.md)

An agent-centred perspective on unifying FPGA and embedded development around
shared requirements, interface contracts, coordinated changes, and system-level
evidence. A real-time control example follows the process across architecture,
CPU offloading, implementation, verification, and joint debugging.

### [Servo position control on an FPGA](sevocontrol_fpga.md)

Compare dedicated RTL with a soft RISC-V controller for four synchronized axes.
The [interactive guide](servo/index.html) includes architecture
diagrams, a timing calculator and a weighted decision matrix.

## Deploy the standalone servo guide

Serve `servo/` as the site root. For a local preview, run
`python -m http.server 8001 --directory servo` and open `http://localhost:8001/`.

For Cloudflare Pages, create a separate project using the repository root,
no framework, a blank build command and `servo` as the output directory.
For direct upload, upload the `servo` folder. All assets are included.

## Preview and deploy the FPGA guides

From the repository root, run `python -m http.server 8000 --directory website`
and open `http://localhost:8000`. The Mind Trap is the landing page and Working
Together is at `/working-together/`.

For [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/build-configuration/),
connect this repository, select `main` as the production branch, and use these settings.

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Root directory | Repository root |
| Build command | Leave blank |
| Build output directory | `website` |

For a Pages [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
project, upload the `website` directory in the Cloudflare dashboard. The directory
already contains the HTML, styles, JavaScript, and image required to serve the site.
