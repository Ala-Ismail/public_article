# Where can Australia win in AI?

Imagine an Australian mining company buys a system that tells its maintenance crew which conveyor rollers are likely to fail. The sensors are imported, the model runs in a Sydney data centre and the software supplier is based overseas. The mine avoids an expensive shutdown. Australia has done well out of AI.

Now a mine in Chile wants the same system. Who gets the call?

That second sale is the part of the AI race I think Australia should worry about. We can get a substantial productivity gain from the first installation and still miss the opportunity to build an export industry around it. We can even pay for much of the engineering through the first purchase and then pay licence fees to use the result at every subsequent site.

I would put Australia's next dollar of industrial AI funding into getting Australian engineering teams from that first installation to the second sale. I would actively recruit overseas AI suppliers willing to do product development here. Inference deserves a large part of that engineering effort. Custom silicon deserves a much more selective bet.

## What would we copy from Asia?

It is easy to look at Asia's AI powerhouses and conclude that Australia is behind all of them. It is harder to name the race they are all running.

In China, the [DeepSeek-V3 technical report](https://arxiv.org/abs/2412.19437) describes a model with 671 billion parameters that activates 37 billion for each token. The team worked across model architecture, numerical precision and communication between processors. A country that wants to compete at that level needs a team capable of doing it again when the next generation of hardware arrives. Buying enough GPUs for one training run gets us through one budget cycle.

Taiwan's [TSMC](https://www.tsmc.com/english/dedicatedFoundry/technology/cowos) and South Korea's [Samsung](https://semiconductor.samsung.com/dram/hbm/hbm3e/) have a different relationship with that same model. Samsung makes high-bandwidth memory. TSMC's CoWoS packaging brings logic and stacks of memory together in the same package. A change in which model leads the benchmarks can leave demand for both technologies intact. Their bargaining power comes from years spent solving manufacturing problems that many competing chip designers need solved.

Singapore offers Australia a more immediately useful example. [AI Singapore's 100 Experiments programme](https://aisingapore.org/innovation/100e/) brings engineers and co-funding to companies with an AI problem. That addresses a familiar gap. The people who know what a fault costs often have no experience building a model, and the people who can build the model have never had to act on one of its predictions.

I would borrow that arrangement and add a question to the funding application. Which other operator has agreed to try the product if the first trial works?

## Companies already look at Australia. What do they see?

In August 2024, [Microsoft and Telstra announced two purchases](https://news.microsoft.com/en-au/features/telstra-and-microsoft-expand-strategic-partnership-to-power-australias-ai-future/). Microsoft signed contracts for the first routes on Telstra's intercity fibre network. Telstra committed to 21,000 Microsoft 365 Copilot licences. In the same deal, Australia was a supplier of infrastructure and a large customer of AI software.

Both are good reasons for Microsoft to be here. Neither tells us where the next version of Copilot will be designed.

Consider [Canva's use of OpenAI models in Magic Studio](https://openai.com/index/canva/). A customer opens Canva to produce a presentation, edit an image or lay out a document. Canva decides how those tools work together and has a direct relationship with the designer. An improvement in an overseas model can make an Australian product more useful to customers around the world.

That is why I would hesitate to declare Australia a loser on the strength of a count of domestic foundation models. I would be much more concerned if our best engineers spent their careers adapting imported products for one Australian customer at a time. A busy local consulting industry can coexist with very little software export revenue.

## Is inference the opportunity?

Go back to the conveyor. Monitoring the rollers, known as idlers, is already a commercial business. [Vayeron's Smart-Idler](https://vayeron.com/) is one example. Consider a hypothetical design for a similar maintenance problem.

Suppose 10,000 rollers each produce one health assessment a day. On a day when all are healthy, a model with a false positive rate of just 0.1% will flag ten rollers on average. If the crew can inspect four, the backlog starts on day one. A faster inference engine will let us produce the same bad work list sooner.

The maintenance planner needs to know which four inspections are worth doing before the next scheduled stop. To answer that, the engineering team needs the history of the bearings the crew actually removed. Was there damage? How far in advance did the signal change? What else changed that week? A shift in belt speed might explain a change in vibration across hundreds of rollers.

Now we can make an informed decision about inference, the work of running a trained model on new data.

- **At the sensor**, simple signal processing might be enough to identify a change worth recording. A battery-powered device has to earn every extra calculation through savings elsewhere, often in radio transmissions.
- **At a site gateway**, a model can compare neighbouring rollers under the same load and keep working when the external link is down.
- **In a data centre**, a service can compare months of history across sites, check how well the model travels and prepare the next maintenance schedule. An overnight job can tolerate quite a long network delay.

Australia's distance from other markets matters differently in each case. A local data centre offers little advantage to an overseas customer running an overnight batch job if compute is cheaper elsewhere. For the mine with an unreliable link, even Perth can be too far away.

I would focus on inference where we can sell a better operating result. For this system the useful benchmark is how many impending failures the crew catches with four inspections a day, how much warning it gets and what each avoided stoppage costs. The existing maintenance routine and a simple vibration threshold should both be in the trial. Either might win.

## When should Australia design the chip?

An Australian team can design a chip and contract out fabrication. The harder question is who will buy enough units to pay for the design.

Suppose custom silicon saves A$10 per sensor after packaging and test, and development costs A$5 million. It takes 500,000 units to recover that investment before financing, software support or a second attempt at the silicon. Our 10,000-roller mine gets us 2% of the way there, assuming a chip in every roller. Move inference to a handful of gateways and the market for that particular chip almost disappears.

Change one assumption and I might change my answer. If the chip extends battery life enough to eliminate a field service visit, the saving to the operator could dwarf the component saving. A supplier able to capture some of that value can justify a more expensive device. A design that also works in pumps, fans and motors has a much larger potential market.

That is where I would direct Australian silicon funding. Pay engineers to measure the workload on available processors, prototype the parts that struggle on an FPGA where appropriate, and get equipment manufacturers to commit to volumes. Back a chip or a licensable block of circuitry when the measurements and orders support it. The first engineering hire might be someone who understands bearings.

## Give an overseas supplier a reason to put its engineers here

A supplier choosing between Singapore and Perth can serve Australian accounts from either city. What would make it move a product team to Perth?

Imagine two resources companies offer paid trials at sites with different equipment, access to maintenance records under agreed conditions, time with reliability engineers and a purchase order if the system meets a published performance target. One operator also offers a trial at an overseas operation. A university lab can help investigate the failures that are hardest to reproduce in the field.

That offer could take years out of a small supplier's search for its first credible customer. Australia has a particular advantage in being able to assemble that offer in mining. A large fleet generates repeated observations, skilled crews can tell an engineer what actually broke, and operators with international businesses can introduce a supplier to its next market. None of that access comes automatically with an Australian postcode.

There is a deal to negotiate. The operator will want to protect its production data. The supplier needs the right to reuse the engineering it develops. Agree up front which records stay on site, which improvements can travel and who can sell the resulting product. Where public money is involved, I would pay the final instalment when the Australian team deploys at a second independent customer and can demonstrate how little had to be rebuilt.

A foreign company that gives its Australian engineers responsibility for a worldwide product line is worth courting. A local reseller with an exclusive territory may create fewer opportunities for Australian engineers, even if every share is Australian-owned. The foreign parent can still move the work. That is a reason to back local founders alongside it and to ask where the design rights, supplier contracts and recurring revenue will sit.

## What should be sovereign?

For the mine, I would start with a practical test. If the model provider withdrew service on Friday, could the operator still produce Monday's inspection list? Could it export its records, run a fallback and evaluate a replacement against known failures?

For some public services, control over hosting, model weights and updates may also be essential. Australia needs people capable of training and evaluating models to judge those requirements intelligently. A nationally owned model answers only one part of the question. It does little for the operator whose inspection history is locked inside a discontinued application.

A data centre can earn a return selling compute. A mine can earn a return buying it. The industrial opportunity between them is to build a product that gets better each time an Australian engineer learns why a prediction was wrong.

Five years after funding the first installation, I would ask how many other operators bought the system, how much revenue came from overseas and who employs the engineers designing the next version. When the call comes from Chile, I want someone in Australia to be able to quote a price.
