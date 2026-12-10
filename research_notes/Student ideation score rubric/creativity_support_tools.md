# Creativity Support Tools (CST): design principles and validated instruments for an ideation score

Scope note: these notes gather evidence on what CST research says matters, and how it is measured, so that an "ideation score" rubric can borrow validated dimensions. They do not evaluate Grove. Where a claim was read in the primary full text it is marked [full text]; where only an abstract, landing page or secondary summary was available it is marked [abstract/secondary].

## 1. Validated instruments: the Creativity Support Index (CSI), its critiques and revisions, and other instruments

### Takeaway
The CSI (Cherry & Latulipe 2014) is the only widely used, psychometrically developed CST questionnaire: six factors, two 0–10 items each, and NASA-TLX-style paired comparisons that weight the factors by how much each one matters *for the task*. Its per-factor internal consistency is mostly good, but test-retest is middling (overall r = 0.65; Collaboration 0.24). The one independent confirmatory study found high loadings but poor discriminant validity: Exploration, Enjoyment and Collaboration correlate at 0.86–0.92. It is a self-report of the tool's *felt* support, not a measure of ideation output.

### Cited Findings

**CSI: structure and scoring** [full text]
- Citation: Erin Cherry & Celine Latulipe (2014). "Quantifying the Creativity Support of Digital Tools through the Creativity Support Index." *ACM TOCHI* 21(4), Article 21, 25 pp. DOI 10.1145/2617588 — [PDF](https://mkremins.github.io/refs/CSI.pdf); [ACM DL](https://dl.acm.org/doi/10.1145/2617588)
- The six factors are Collaboration, Enjoyment, Exploration, Expressiveness, Immersion and Results Worth Effort. Each has two agreement statements rated from "Highly Disagree" (0) to "Highly Agree" (10). Factor names are hidden and the items are not grouped by factor when the survey is given. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- The final items (Table II):
  - **Exploration:** "It was easy for me to explore many different ideas, options, designs, or outcomes, using this system or tool." / "The system or tool was helpful in allowing me to track different ideas, outcomes, or possibilities."
  - **Expressiveness:** "I was able to be very creative while doing the activity inside this system or tool." / "The system or tool allowed me to be very expressive."
  - **Immersion:** "My attention was fully tuned to the activity, and I forgot about the system or tool that I was using." / "I became so absorbed in the activity that I forgot about the system or tool that I was using."
  - **Enjoyment:** "I would be happy to use this system or tool on a regular basis." / "I enjoyed using the system or tool."
  - **Results Worth Effort:** "I was satisfied with what I got out of the system or tool." / "What I was able to produce was worth the effort I had to exert to produce it."
  - **Collaboration:** "The system or tool allowed other people to work with me easily." / "It was really easy to share ideas and designs with other people inside this system or tool."

  — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Paired-factor weighting:** there are 15 pairwise comparisons, every factor against every other. Each answers the stem "When doing this task, it's most important that I'm able to…". The six descriptions offered are: "Be creative and expressive", "Become immersed in the activity", "Enjoy using the system or tool", "Explore many different ideas, outcomes, or possibilities", "Produce results that are worth the effort I put in" and "Work with other people". A factor's count therefore runs from 0 to 5. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Scoring:** each factor's two items are summed (max 20). Each subtotal is multiplied by that factor's comparison count, the products are summed, and the total is divided by 3 to give a score out of 100. The authors offer a grade mapping: above 90 is an "A", excellent support; below 50 is an "F". — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **When to give each part:** the agreement items are completed once per tool, and the paired comparisons once per *task*. The weights describe the task, not the tool, and the authors say a CSI score reflects tool × task × user expertise together ("We are unlikely to report an overall CSI score for a complex product such as Adobe Illustrator, because that would be meaningless"). The survey takes about 5 minutes. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Worked example:** novices writing collaboratively in Google Docs (N = 16) scored 87.73 (SD 11.30). Average factor counts: Collaboration 3.63, Expressiveness 3.19, Exploration 2.56, Results Worth Effort 2.50, Immersion 1.94, Enjoyment 1.19. So the paired comparisons themselves show what a task's users value. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Rules for use:** the authors "strongly recommend against rewording any questions". With reworded items, researchers must recompute Cronbach's alpha and must not report an index score. They do not recommend dropping a factor; if a factor is problematic, report the score with and without it. Without the paired comparisons, only per-scale results may be reported, not the index. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)

**CSI: development and psychometrics** [full text]
- **Origin of the factors:** 300 Mechanical Turk workers rated 19 creativity-related words. A principal components analysis (Kaiser rule) extracted six components. A "motivation/imagination" component was dropped because the CSI rates the tool, not the person. Collaboration did not load strongly; only 35.6% rated it essential. It was kept on theoretical grounds (Shneiderman 2007; Howe 2000). — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Item reduction:** a factor analysis was run per scale with oblique rotation. Items loading above 0.40 on two factors were discarded, as were items with corrected item-total correlation below 0.60, leaving the two best items per scale. Cronbach's alpha in the development sample (Table IX): Results Worth Effort .925, Exploration .734, Collaboration .827, Immersion .707, Expressiveness .900, Enjoyment .930. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Test-retest** (N = 12, a simple sketching tool, 30-minute free sketch, sessions 3 weeks apart; Table VI): overall CSI r = 0.65 (the table prints 0.636). Per scale: Results Worth Effort 0.695, Exploration 0.643, Collaboration 0.238, Enjoyment 0.806, Expressiveness 0.494, Immersion 0.382. The authors call this "very good" overall and "satisfactory" for all but Collaboration. Note that Expressiveness (0.49) and Immersion (0.38) are also low by usual psychometric standards, and N = 12 is very small. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Alphas in field studies** (Table VII):
  - Photoshop, n = 5: mostly above .87, but Exploration .467.
  - Sketchbook Express, n = 11: Exploration .519, Immersion .568, Collaboration .281.
  - BiCEP, n = 16: all .75–.87.

  The **Exploration scale was the least internally consistent** in two of three studies. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Collaboration problems:** participants doing solo tasks wanted to answer "N/A" and left the slider in the middle. The CSI app now offers N/A, which codes the item as "Highly Disagree"; because Collaboration then gets low weight from the paired comparisons, its effect on the index is limited. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- **Reference scores** (novices): Photoshop 84.2, Sketchbook Express 64.8, BiCEP 76.5, Google Docs collaborative writing 87.7. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- Earlier versions: Carroll & Latulipe et al. 2009 (Beta CSI, C&C) and Cherry & Latulipe 2009 (C&C). — [ResearchGate: "The creativity support index"](https://www.researchgate.net/publication/221519297_The_creativity_support_index)

**Independent validation and critique of the CSI**
- Murturi, Yee-King, Walton-Rivers, Scott & Gillies (2025). "Melete: Validating the Creativity Support Index as a Metric for Evaluating the Integration of AI In Software Pipelines." HHAI-WS 2025 (Synergy workshop), CEUR-WS Vol-4074 — [PDF](https://ceur-ws.org/Vol-4074/paper9-7.pdf) [full text]
  - **Design:** 99 undergraduate games students each did three 15-minute level-design conditions, giving 297 CSI responses. A confirmatory factor analysis was run in AMOS.
  - **Loadings:** all standardized loadings were 0.76–0.95, mean 0.89.
  - **Inter-factor correlations:** Collaboration–Enjoyment 0.92; Explore–Express 0.92; Collaboration–Explore 0.90; Enjoy–Results 0.89; Enjoy–Explore 0.86.
  - **Discriminant validity failed** for Collaboration, Enjoyment and Exploration (by the authors' Fornell-Larcker-style table, MSV > AVE).
  - **Fit:** the six-factor model gave χ² = 104.1, RMSEA 0.072, TLI 0.971. A three-factor model of Expressiveness, Immersion and Results Worth Effort fit better (χ² = 14.15, RMSEA 0.065, TLI 0.987) and showed no discriminant problems.
  - **Recommendation:** disentangle the measures and build a "robust set of questionnaires."
  - **Weakness to flag:** the 297 responses are repeated measures from the same people (3 per participant) and were analysed as if independent. This is a workshop paper, and its fit-index reporting is internally inconsistent (the text says TLI improved "0.971 vs. 0.987", which is in the opposite order). Treat it as suggestive, not definitive.
- **Inference for the rubric:** in practice, Exploration may not be separable from general positive affect (enjoyment) when measured by self-report. A rubric that wants to rate exploration should use *behavioural or artefact* evidence of exploration — alternatives generated, compared, kept — rather than "it was easy to explore".

**CSI revisions and other self-report instruments**
- **MICSI (Mixed-Initiative CSI):** an extension of the CSI for human-AI co-creation. Secondary sources describe it as adding perceived control/agency and communication with an AI partner (communication, alignment, agency, partnership). I could not confirm the original paper, authors or psychometrics; it is often attributed to Lin, Agarwal & Riedl (2022, "Creative Wand") but that is unverified. It has been used in only 2 of 173 CST evaluations, 2015–2024. — [Beyond Prompts (Lin et al., arXiv 2305.07465)](https://ar5iv.labs.arxiv.org/html/2305.07465); [Cox et al. 2025](https://arxiv.org/html/2505.01601v1) [secondary]
- **NASA-TLX** (Hart & Staveland 1988): the template for the CSI's structure and weighting. It measures workload, not creativity support. It was used in 19 of 173 CST evaluations, 2015–2024. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf); [Cox et al. 2025](https://arxiv.org/html/2505.01601v1)
- **Other measures across 173 CST evaluations, 2015–2024** (Cox et al. 2025):
  - Usability: 101 studies (84 with ad hoc items, 20 SUS, 4 USE, 3 UEQ).
  - CSI, all or part: 50 studies.
  - Other creativity-support measures: 5 ad hoc, 2 CESR, 2 MICSI.
  - Fluency (number of ideas): 34. Flexibility: 13. Elaboration: 15. Originality: 15. Diversity: 10.
  - Self-rated artefact quality: 34. Third-party ratings: 48.
  - Learning outcomes: 11.
  - "No validated measure for perceived ownership or agency emerged."

  — [Cox, Djernæs & van Berkel 2025, "Beyond Productivity: Rethinking the Impact of Creativity Support Tools," C&C '25, DOI 10.1145/3698061.3726924](https://arxiv.org/html/2505.01601v1) [full text, first two-thirds]
- **Ideation-output metrics (Shah, Vargas-Hernandez & Smith 2003),** "Metrics for Measuring Ideation Effectiveness," *Design Studies* 24(2): 111–134. Four metrics:
  - Quantity and Variety, which describe a *set* of ideas.
  - Novelty and Quality, which describe *individual* ideas.

  Ideas are broken into function/attribute components and novelty is scored from relative frequency in the sample. This is the standard engineering-design ideation metric set. — [BYU Design Review summary](https://www.designreview.byu.edu/collections/ideation-techniques-assessing-the-effectiveness-of-your-brainstorming-session); [Cambridge core-reader paper on aggregation](https://www.cambridge.org/core/product/FCE7D4AAC014E42A684D6756D22EBC44/core-reader); [Refined metrics (NAU)](https://experts.nau.edu/en/publications/refined-metrics-for-measuring-ideation-effectiveness/) [secondary]
- **Kerne et al. (2014),** "Using Metrics of Curation to Evaluate Information-Based Ideation," *ACM TOCHI* 21(3), DOI 10.1145/2591677. A battery of ideation metrics adapted from engineering-design creative cognition:
  - Elemental metrics: Fluency, Flexibility, Novelty, and others.
  - Holistic metrics, which rate the assemblage as a whole.

  Applied in experiments with 44 and 49 participants; spatial and semantic coupling of curation and visualization increased fluency, flexibility and novelty. This is the closest thing to a validated **ideation-specific, artefact-scored** CST metric suite. — [PDF](https://ecologylab.github.io/research/publications/a14-kerneInfoBasedIdeationToCHI.pdf); [Crossref](https://api.crossref.org/works/10.1145%2F2591677) [abstract/secondary]
- **Homogenization as an evaluation criterion:** Anderson, Shah & Kreminski (CHI EA 2024), "Evaluating Creativity Support Tools via Homogenization Analysis," propose measuring how far a CST makes different users' outputs alike. — [ACM DL 10.1145/3613905.3651088](https://dl.acm.org/doi/full/10.1145/3613905.3651088); [PDF](https://mkremins.github.io/publications/Homogenization_CHI2024.pdf) [abstract]

### Inferences
- The CSI's *mechanism* fits a rubric well: fixed dimensions, weights set by what matters for the task, and a score out of 100 with a grade-style reading. Its *items* do not fit: they are user self-reports about a tool, not observable properties of a student's process. The paired-comparison weighting is the most borrowable idea. Weight each dimension by its importance to *this* task (ideation for a software spec), and publish the weights.
- Because Exploration is the CSI scale with the weakest internal consistency (in 2 of 3 field studies) and the poorest discriminant validity (r ≈ 0.86–0.92 with Enjoyment and Expressiveness in the Melete study), an "exploration" criterion should be anchored on behavioural evidence rather than on a "felt it was easy" survey.
- No validated instrument measures ownership or agency over AI contributions (Cox et al. 2025). Grove's process-level provenance (ink versus pencil) has no validated psychometric anchor; it would have to be justified on other evidence, such as the over-reliance literature.

### Gaps
- "Hwang 1994" (named in the brief): I could not identify a CST instrument by that author and year; the lead may be a mis-citation. Not verified.
- I could not get the full text of Remy et al. 2020 or Frich et al. 2019, so their per-method percentages (for example, how many of the 113 papers used the CSI) are unconfirmed.
- MICSI: original paper, item wording and psychometric properties not found.
- I did not find a published CSI factor-weight norm for ideation tasks specifically; the weights come from each study's own paired comparisons.
- I found no published CFA of the CSI beyond the Melete workshop paper.

## 2. CST design principles: Shneiderman, Resnick et al., and the NSF workshop

### Takeaway
The canonical set is 12 design principles from the 2005 NSF workshop, led by Resnick et al. and published in Shneiderman et al. 2006. The first three are the ones repeatedly cited: support exploration; low threshold, high ceiling, wide walls; support many paths and many styles. The workshop's consensus adds "powerful history keeping". Evaluation should be multidimensional and longitudinal (MILCs), not short controlled lab studies alone. The principles are expert consensus drawn from design experience, not empirically validated.

### Cited Findings
- Citation: Ben Shneiderman, Gerhard Fischer, Mary Czerwinski, Mitch Resnick, Brad Myers et al. (2006). "Creativity Support Tools: Report From a U.S. National Science Foundation Sponsored Workshop." *International Journal of Human–Computer Interaction* 20(2): 61–77 — [PDF](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf) [full text]
- **The 12 principles,** verbatim list. They are the same as Resnick, Myers, Nakakoji, Shneiderman, Pausch, Selker & Eisenberg, "Design Principles for Tools to Support Creative Thinking" (2005 NSF workshop report). — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf); [academia.edu listing](https://www.academia.edu/126307555/Design_Principles_for_Tools_to_Support_Creative_Thinking)
  1. Support exploration.
  2. Low threshold, high ceiling, and wide walls.
  3. Support many paths and many styles.
  4. Support collaboration.
  5. Support open interchange.
  6. Make it as simple as possible, and maybe even simpler.
  7. Choose black boxes carefully.
  8. Invent things that you would want to use yourself.
  9. Balance user suggestions with observation and participatory processes.
  10. Iterate, iterate, then iterate again.
  11. Design for designers.
  12. Evaluate your tools.
- **What the principles mean:** "low threshold to enable easy entry for novices, high ceiling to enable experts to work on increasingly sophisticated projects, and wide walls to support a wide range of possible explorations". The third principle reminds designers "that users will work in unpredictable ways". What distinguishes these from other user-interface principles is that "they emphasize easy exploration, rapid experimentation, and fortuitous combinations that lead to innovations." — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- **Workshop consensus:** "Promote low floors, high ceilings, wide windows, and powerful history keeping" and "Support exploratory search, visualization, collaboration, and composition." — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- **Engineering design steps cited as creative-process scaffolds** (Adams, Turns & Atman 2003): problem definition → gather information → generate ideas ("brainstorm and list alternatives") → modelling → feasibility → evaluation ("compare alternatives") → decision ("select one solution") → communication → implementation. — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- **Evaluation stance:** there was "little sympathy" for short controlled lab studies with "toy" problems. Instead: "no single study, no single method, and no single metric was adequate in isolation". Measures could include "number, quality, and diversity of work products" and reactions from informed colleagues. Researchers should "distinguish between software features that are merely novel and those that are demonstrably effective in enabling users to produce creative outcomes." Recommended: multidimensional in-depth longitudinal case studies (MILCs), combining "objective measures, expert opinion, short experiments, and long-term case studies." — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- Shneiderman (2007), "Creativity Support Tools: Accelerating Discovery and Innovation," *Communications of the ACM* 50(12): 20–32. The CACM follow-up restates these themes; I did not read its full text in this pass. — [CiteSeerX PDF](https://citeseerx.ist.psu.edu/document?repid=rep1&type=pdf&doi=900c0a5397380deed9f364c7abc4ded840773c05) [not read; bibliographic]
- Shneiderman (2009), "Creativity Support Tools: A Grand Challenge for HCI Researchers" — [PDF](https://www.cs.umd.edu/~ben/papers/Shneiderman2009Creativity.pdf) [not read]
- **Evidence status:** the authors say plainly that the principles come from experience: "we recognize that these principles could be made more precise… but from experience we know that such compact sets of guidelines help to provoke discussion." They are expert consensus, not tested effects. — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)

### Inferences
- For a student-ideation rubric the most transferable principles are:
  - support exploration;
  - a low threshold, meaning a novice can start without a blank-page wall;
  - wide walls, meaning the tool does not funnel every student to the same idea;
  - many paths and many styles, meaning more than one route through the work;
  - history keeping;
  - open interchange, meaning the work leaves the tool in usable formats.

  "High ceiling" matters less for a course tool than for professional software. "Collaboration" applies only if the assignment is collaborative.
- "Support many paths and many styles" pulls against fixed staged workflows. A rubric should reward structure that can be entered and revisited flexibly, not only completion of a sequence.

### Gaps
- I did not read the full text of Shneiderman 2007 (CACM) or the 2009 paper, so any additional principles in them, such as "eight activities" lists, are not recorded here.
- I found no empirical test of the 12 principles as a set, for example a study showing that tools meeting more principles produce more creative outcomes.

## 3. Evidence for exploration, version history and side-by-side alternatives

### Takeaway
There is solid, convergent evidence that keeping several alternatives alive *in parallel* improves outcomes. The best evidence is the controlled experiment of Dow et al. 2010: better results, more divergence and higher self-efficacy. Tools that hold alternatives in place make people survey more options, faster (Juxtapose). Field observation shows that creative workers need experimentation, variation and evaluation, and are poorly served by a "single-state document". The evidence for *history and versioning* tools specifically is mostly usability-level, with small samples.

### Cited Findings
- **Dow, Glassco, Kass, Schwarz, Schwartz & Klemmer (2010),** "Parallel Prototyping Leads to Better Design Results, More Divergence, and Increased Self-Efficacy," *ACM TOCHI* 17(4), Article 18, DOI 10.1145/1879831.1879836 — [manuscript](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf); [Crossref](https://api.crossref.org/works/10.1145%2F1879831.1879836) [abstract/secondary]
  - Between-subjects experiment, N = 33, designing web advertisements under time limits.
  - Parallel prototyping, with several alternatives critiqued together, beat serial iteration on performance (click-through and expert ratings) and on divergence (independent raters judged how different each participant's set of prototypes was).
  - Parallel participants reported a larger gain in task-specific self-efficacy and responded more positively to critique.
  - **Caveat:** Murphy et al. (2022) found no performance difference between parallel and iterative prototyping with *physical* prototypes, so the effect may depend on the task or medium. — [Murphy et al. 2022 PDF](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/Murphy2022_Article_ComparingParallelAndIterativeP.pdf) [secondary]
- **Terry & Mynatt (2002),** "Recognizing Creative Needs in User Interface Design," *Creativity & Cognition 2002*, pp. 38–44 — [PDF](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf) [full text]
  - **Method and finding:** three case studies (interview plus a demonstrated task) of open-ended image work, framed by Schön's reflection-in-action. "The creative process requires experimentation, the exploration of variations, and the continual evaluation of one's progress… modern user interfaces… impose a linear progression through tasks that is a poor fit for creative pursuits."
  - **The "Single State Document Model":** a document can be "in one, and only one, state at any particular time", which imposes "a serial, linear progression" at odds with the "messy," iterative creative process.
  - **How people handle variations:** variations kept "in place" (in the same document) tended to be developed in parallel; variations kept in separate files were developed sequentially.
  - **How people evaluate:** users compare "in time" (undo/redo) rather than "in space" (side by side) when the tool offers no side-by-side view.
  - **Why variations matter:** generating them "enables the individual to better understand the problem, its boundaries, and potential solutions."
  - **Designs proposed:** Side Views (on-demand previews of commands), Parameter Spectrums, and the Design Horizon (multiple versions and previews of possible future states).
  - **Weakness:** the evidence is three qualitative case studies; there is no outcome measure.
- **Terry, Mynatt, Nakakoji & Yamamoto (2004),** Parallel Pies (CHI 2004): an interface for producing, manipulating and evaluating alternatives side by side in one image-editing space. The NSF workshop cites the Terry & Mynatt work as an "impressive example" of multidimensional CST research. — [CHI 2004 PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf); [Terry UIST02 (Side Views)](https://www.lri.fr/~mbl/FundHCI/papers/Terry-UIST02.pdf); [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf) [abstract/secondary]
- **Hartmann, Yu, Allison, Yang & Klemmer (2008),** "Design As Exploration: Creating Interface Alternatives through Parallel Authoring and Runtime Tuning" (Juxtapose), UIST 2008, Best Student Paper. Parallel editing and execution of code alternatives. In a summative study (N = 18), designers could "survey more options, faster." No numerical quality effects are reported on the project page. — [Stanford project page](https://hci.stanford.edu/research/juxtapose) [abstract/secondary]
- **Lunzer (1999 onward) and Lunzer & Hornbæk,** "subjunctive interfaces": users "establish, view and adjust multiple scenarios in parallel" and compare results side by side. Evidence comes from task studies of data and query exploration. — [OzCHI 2003 PDF](https://hjemmesider.diku.dk/~kash/papers/OzCHI2003_lunzer.pdf) [abstract/secondary]
- **Kery, Horvath & Myers (2017),** "Variolite: Supporting Exploratory Programming by Data Scientists," CHI 2017 (Honorable Mention). A survey of 70 data scientists found they avoid standard version control for exploratory work. Variolite adds local versioning of chunks of code; a preliminary usability study found it "usable and desirable". The evidence is need-finding plus usability, not outcome effects. — [CMU HCII news](https://hcii.cmu.edu/news/chi-preview-variolite-supporting-exploratory-programming-data-scientists); [scispace PDF](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf) [abstract/secondary]
- **Exploration as tracking:** the CSI's own Exploration item 2 is "The system or tool was helpful in allowing me to track different ideas, outcomes, or possibilities". The instrument's designers counted keeping a record of alternatives as part of exploration, not only generating them. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)

### Inferences
- The strongest evidence-based criterion is **multiple alternatives developed in parallel and compared side by side, before one is chosen** (Dow et al. 2010; Terry & Mynatt 2002). An ideation score should reward both how many genuine alternatives there are and whether they were *compared*, not just generated.
- History and versioning are well-motivated (by the NSF consensus and need-finding studies), but their outcome evidence is weaker. Weight "history is kept and inspectable" as an enabling condition, not as an outcome.
- Terry & Mynatt's critique of "linear progression through tasks" warns any staged tool directly. A rubric should check whether stages can be revisited, and whether alternatives can coexist *within* a stage, rather than rewarding linear completion.

### Gaps
- I found no controlled study isolating "keep dropped alternatives forever, with a reason" as an intervention. The rationale-capture benefit is inferred from design-rationale and reflection literatures, not from CST outcome studies.
- I did not obtain numerical results (effect sizes, means) for Juxtapose or Parallel Pies.
- I did not find studies of branching-history tools with students or novices, as opposed to designers and data scientists.

## 4. Scaffolding versus flow: structured or staged workflows versus open canvases for novices

### Takeaway
Structure helps novices up to a point. Constraints have an inverted-U relationship with creativity. Lightweight prompts such as heuristic cards, and examples given *early*, broaden novice ideation. Examples given late, or AI ideas, increase conformity and homogenization. The risk of over-structuring is real but rarely measured directly in CST studies; the closest evidence is the constraints review and the fixation, conformity and homogenization findings.

### Cited Findings
- **Acar, Tarakci & van Knippenberg (2019),** "Creativity and Innovation Under Constraints: A Cross-Disciplinary Integrative Review," *Journal of Management* 45(1): 96–121, DOI 10.1177/0149206318805832. Integrating findings across fields, they propose "an inverted U-shaped effect of constraints on creativity and innovation" through motivational, cognitive and social mechanisms. The literature is fragmented, with "conflicting findings". — [accepted manuscript, City Research Online](https://openaccess.city.ac.uk/20459) [abstract/secondary]
- **Design fixation:** Jansson & Smith (1991) defined fixation as "blind adherence to a set of ideas or concepts limiting the output of conceptual design". Engineering students and professionals copied features from an example, even flawed features, after being told not to. Fixation occurs regardless of experience, and follow-up work finds that examples can trigger it. — [Cambridge AI EDAM review of design fixation](https://www.cambridge.org/core/journals/ai-edam/article/design-fixation-classifications-and-modern-methods-of-prevention/A4F74AE59E42615EC7FDF1DAD3553FFC); [Springer IJTDE 2019](https://link.springer.com/article/10.1007/s10798-019-09528-2) [secondary]
- **Kulkarni, Dow & Klemmer (2012/2014),** "Early and Repeated Exposure to Examples Improves Creative Work" (CogSci 2012; Springer chapter 2014):
  - N = 81, drawing alien-planet creatures.
  - Early exposure to examples improved creativity, measured by novel features and rater scores. Repeated exposure interspersed with work did better still.
  - *Late* exposure "increases conformity, but does not improve creativity".
  - Participants who saw examples produced fewer drawings, a quantity–quality trade-off.

  — [Stanford page](https://hci.stanford.edu/publications/paper.php?id=206); [PDF](https://www.cs.cmu.edu/~spdow/files/RepeatedExamplesCogSci2012.pdf) [abstract/secondary]
- **Design Heuristics cards** (Daly, Yilmaz, Seifert et al.): 77 empirically derived heuristics, each on a card with examples. With first-year engineering students, the cards led to more diverse and creative concepts. Use of heuristics relates significantly to the rated creativity of concepts among industrial and engineering designers. This is evidence that light, optional prompts scaffold novice ideation without prescribing content. — [Kramer et al., Advances in Engineering Education 4(4)](https://advances.asee.org/wp-content/uploads/vol04/issue04/Papers/AEE-16-Kramer.pdf); [Yilmaz et al., Design Science, "How do designers generate new ideas?"](https://www.cambridge.org/core/product/FD0A4BE84DD124CFBB2253A1DFAB18FD); [Daly et al., "Teaching design innovation skills"](https://dalyresearch.engin.umich.edu/wp-content/uploads/sites/237/2021/01/Daly_Yilmaz_Seifert_Leahy-Teaching_design_innovation_skills.pdf) [abstract/secondary]
- **AI and homogenization:**
  - Doshi & Hauser (2024), "Generative AI enhances individual creativity but reduces the collective diversity of novel content," *Science Advances* 10(28): eadn5290. Access to AI ideas made stories rated more creative, especially among less creative writers, but AI-assisted stories were more similar to each other. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/38996021/); [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532)
  - Anderson, Shah & Kreminski (2024), "Homogenization Effects of Large Language Models on Human Creative Ideation," C&C '24. Users assisted by an LLM produced more semantically similar ideas than users of a non-AI CST, *without* more individual fixation; the homogenization comes from the LLM giving different users similar ideas. — [arXiv 2402.01536](https://arxiv.org/html/2402.01536v2); [PDF](https://mkremins.github.io/publications/Homogenization_C&C2024.pdf)
- **Structured process as a scaffold:** the NSF workshop lists engineering design steps (define → gather → generate alternatives → model → feasibility → compare alternatives → decide → communicate) as structures "increasingly taught explicitly". It also lists "support many paths and many styles" and warns that creative composition "is different from a routine production process that can be prescribed." — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- **Terry & Mynatt (2002):** interfaces that "impose a linear progression through tasks" are "a poor fit for creative pursuits". All users, not just novices, needed near-term experimentation. — [Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf)

### Inferences
- **Help when stuck:** prompts that start a sentence or give a frame, and examples from *other* domains offered early and on demand, are consistent with the heuristics-card and early-example evidence. AI ideas offered to many students carry a measurable homogenization risk (Doshi & Hauser; Anderson et al.). A rubric can reasonably reward:
  - help that frames rather than supplies content;
  - examples drawn from outside the student's own problem;
  - AI suggestions that are gated, attributed, and not shown to the student before their own attempt.
- **Over-structuring:** the inverted-U and "many paths" evidence argues for a criterion of the form "structure is present but optional or revisitable". Examples are stages that can be revisited, no forced order inside a stage, and the student able to add alternatives at any stage. Mandatory linear gates sit on the wrong side of the curve.
- **Group-level diversity:** homogenization is a *class-level* property (how similar students' ideas are to each other). An ideation score for an *environment* could include it, measured at cohort level, not per student.

### Gaps
- I found no direct experiment comparing a staged worksheet with an open canvas for novice software ideation. The evidence is indirect: constraints, examples, heuristics.
- The Siangliulue et al. work on example timing and diversity in crowd ideation was not retrieved.
- Effect sizes for the Design Heuristics studies were not obtained.

## 5. Evaluation practice: how CST studies measure outcomes

### Takeaway
CST evaluation is dominated by user-experience and usability self-report (about 90% of 173 recent studies) and short sessions. Fewer studies rate the artefact itself (about 54%, mostly human ratings), and few measure benefits to the user, such as learning or reflection (about 15%). The field's own recommendation is multi-method and longitudinal: process measures, product measures (expert judges via the Consensual Assessment Technique, Shah-style metrics), and experience measures (CSI), triangulated together.

### Cited Findings
- **Remy, MacDonald Vermeulen, Frich, Biskjaer & Dalsgaard (2020),** "Evaluating Creativity Support Tools in HCI Research," DIS '20, pp. 457–476, DOI 10.1145/3357236.3395474. A survey of 113 papers presenting and evaluating CSTs. Its recommendations:
  - define the tool's goal clearly;
  - connect to creativity theory;
  - recruit domain experts where appropriate;
  - consider longitudinal, in-situ studies;
  - decide whether usability or creativity is being evaluated;
  - build a shared evaluation toolbox as a community.

  A snippet reports that "many evaluations focused on usability instead of creativity". A later paper quotes it: standard usability methods "do not address core dynamics of creative work, such as exploration, experimentation, and deliberate transgression of standards." — [ACM DL](https://dl.acm.org/doi/abs/10.1145/3357236.3395474); [Aarhus Pure](https://pure.au.dk/portal/en/publications/evaluating-creativity-support-tools-in-hci-research/); [ResearchGate](https://www.researchgate.net/publication/342705783_Evaluating_Creativity_Support_Tools_in_HCI_Research) [abstract/secondary]
- **Frich, MacDonald Vermeulen, Remy, Biskjaer & Dalsgaard (2019),** "Mapping the Landscape of Creativity Support Tools in HCI," CHI 2019, DOI 10.1145/3290605.3300619. Reviewed 143 papers (1999–2018), coding device type, complexity, availability, maturity, the part of the creative process supported, user group and evaluation technique. The corpus is dominated by visual, interface and game design. — [Semantic Scholar](https://www.semanticscholar.org/paper/Mapping-the-Landscape-of-Creativity-Support-Tools-Frich-Vermeulen/e1ba0a34e10ddfa9932766df818887d7bb446dec); [Crossref](https://api.crossref.org/works/10.1145%2F3290605.3300619); [Pomona lecture slides (secondary)](https://cs.pomona.edu/classes/cs181dt/assets/slides/L10-CSTs.pdf) [abstract/secondary]
- **Cox, Djernæs & van Berkel (2025),** C&C '25. Of 173 CST evaluations in the ACM Digital Library, 2015–2024 (CHI 55, C&C 28, DIS 16, UIST 16, …):
  - User experience: 155 (~90%).
  - Creative artefact quality: 93 (~54%), of which human ratings 74 and quantitative measures 54.
  - User-centric benefits: 26 (~15%). Within these: developing intrinsic abilities 13, emotional well-being 6, self-reflection 6, self-perception 5.

  The authors recommend holistic evaluation that includes self-reflection and well-being, validated measures for generative AI in CSTs (co-creation, ownership, agency), and longitudinal designs. — [Cox et al. 2025](https://arxiv.org/html/2505.01601v1) [full text, first two-thirds]
- **Consensual Assessment Technique (Amabile):** an artefact is creative to the extent that independent experts in the domain agree it is creative. It is typically rated for novelty and quality or usefulness. Expert judges give stronger inter-rater reliability than novice judges. Miller et al. (2020) found a *negative* relationship between CAT and Shah (SVS) novelty ratings of the same ideas, and inconsistencies in global creativity ratings. **The two product measures do not agree** and should not be treated as interchangeable. — [Miller et al. 2020 PDF (MIT DeCoDE)](https://decode.mit.edu/assets/papers/2020_miller_creat.pdf); [NSF PAR copy](https://par.nsf.gov/servlets/purl/10211415) [secondary]
- **Shah et al. (2003)** ideation metrics: quantity, variety, novelty, quality. These are the standard *output* measures in engineering-design ideation research. — [Cambridge core-reader](https://www.cambridge.org/core/product/FCE7D4AAC014E42A684D6756D22EBC44/core-reader) [secondary]
- **NSF workshop on multi-method evaluation:** "convincing converging research results could emerge when multiple methods and multiple converging metrics were used over long periods". It recommends combining "objective measures, expert opinion, short experiments, and long-term case studies." — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)
- **CSI interpretation caveat:** a CSI score reflects tool × task × expertise together. Comparisons are valid only when one of the three varies at a time, and conditions must be reported. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)

### Inferences
- For a rubric that scores an *environment*, the evidence supports three layers, each with an anchor:
  - **Process affordances**, judged by observing the tool and its logs: alternatives, comparison, history, help, AI gating.
  - **Product evidence**, judged by experts with the CAT, or by Shah-style quantity, variety and novelty over students' idea sets.
  - **Experience**, from student self-report on CSI subscales, given unchanged.

  A single 0–100 number should be reported together with its sub-scores, as the CSI does.
- Learning, self-reflection and self-efficacy are the outcomes CST research measures *least* (about 15%), yet they matter most in an educational setting. A rubric for an educational tool should add them, citing Dow et al. 2010 for self-efficacy and Cox et al. 2025 for the gap.

### Gaps
- Exact method counts from Remy et al. 2020 (how many of the 113 papers used the CSI, expert ratings, longitudinal designs) were not retrieved.
- Amabile's original CAT reliability coefficients were not retrieved in this pass.
- Single-session versus longitudinal counts in Cox et al. 2025 were not found in the portion read.

## 6. Implications for an ideation-environment rubric

### Takeaway
No validated instrument scores an *ideation environment* directly. The CSI is the only psychometric anchor, and it measures users' felt support. The defensible approach is a weighted multi-criterion rubric:
- the criteria are named after CSI factors and the NSF design principles;
- each criterion is scored from observable affordances and process evidence;
- the weights are set the CSI way, by an explicit and published importance judgement for the *task* (student software ideation);
- the rubric is validated against CSI subscales and CAT/Shah product ratings in a pilot.

### Cited Findings (anchors for each candidate criterion)
Weights are my judgement, explained under each criterion. The anchor is the instrument or study that can validate it.

1. **Divergence: multiple alternatives generated and kept alive in parallel.** Weight **High.**
   - *Anchor:* CSI Exploration item 1 ("easy for me to explore many different ideas, options…"), — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf); Shah quantity and variety; Kerne fluency and flexibility — [Kerne et al. 2014](https://ecologylab.github.io/research/publications/a14-kerneInfoBasedIdeationToCHI.pdf).
   - *Evidence:* parallel beats serial on quality, divergence and self-efficacy — [Dow et al. 2010](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf); in-place variations are developed in parallel — [Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf).
   - *Why high:* this is the best-evidenced effect in the CST literature and the core of ideation.
2. **Comparison: alternatives visible side by side and evaluated before convergence.** Weight **High.**
   - *Anchor:* Dow et al. 2010 (critique of several alternatives together); Juxtapose ("survey more options, faster") — [Hartmann et al. 2008](https://hci.stanford.edu/research/juxtapose); subjunctive interfaces — [Lunzer & Hornbæk](https://hjemmesider.diku.dk/~kash/papers/OzCHI2003_lunzer.pdf); the "compare alternatives → decide" design steps — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf).
   - *Why high:* comparison is what turns divergence into a reasoned decision. Without a side-by-side view users compare "in time" via undo, which is weaker — [Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf).
3. **Tracking and history: alternatives, dropped options and the route taken stay inspectable.** Weight **Medium.**
   - *Anchor:* CSI Exploration item 2 ("helpful in allowing me to track different ideas, outcomes, or possibilities"); NSF consensus "powerful history keeping" — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf); Variolite — [Kery et al. 2017](https://hcii.cmu.edu/news/chi-preview-variolite-supporting-exploratory-programming-data-scientists).
   - *Why medium:* strong consensus and need-finding, but little outcome evidence. Its value to *assessment* (instructors seeing process) is extra, not evidence about ideation.
4. **Low threshold: a novice can begin without a blank-page wall.** Weight **High** for an educational tool.
   - *Anchor:* principle 2 — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf); early, repeated examples improve creativity — [Kulkarni et al. 2012](https://hci.stanford.edu/publications/paper.php?id=206); heuristic cards broaden novice concepts — [Kramer et al.](https://advances.asee.org/wp-content/uploads/vol04/issue04/Papers/AEE-16-Kramer.pdf).
   - *Score on:* help is available on demand, frames rather than supplies content, and draws examples from other domains.
   - *Why high:* students are novices by definition. The examples evidence is experimental, though modest in N.
5. **Wide walls and many paths: the structure does not funnel everyone to one route or one idea.** Weight **Medium–High.**
   - *Anchor:* principles 2 and 3; inverted-U for constraints — [Acar et al. 2019](https://openaccess.city.ac.uk/20459); critique of linear progression — [Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf).
   - *Score on:* stages can be revisited, branching is possible at any stage, and there is no forced order inside a stage.
   - *Validate on:* class-level diversity of outputs (homogenization analysis) — [Anderson et al. CHI EA 2024](https://dl.acm.org/doi/full/10.1145/3613905.3651088).
   - *Why:* the risk of over-structuring is real but indirectly evidenced, so it is not top weight.
6. **AI as provocation, not substitution: AI ideas gated, attributed, given after the student's own attempt.** Weight **Medium–High.**
   - *Anchor:* homogenization from LLM ideas — [Doshi & Hauser 2024](https://pubmed.ncbi.nlm.nih.gov/38996021/); [Anderson et al. 2024](https://arxiv.org/html/2402.01536v2); MICSI agency and control dimensions (unvalidated) — [Cox et al. 2025](https://arxiv.org/html/2505.01601v1); late examples increase conformity — [Kulkarni et al.](https://hci.stanford.edu/publications/paper.php?id=206).
   - *Why not High:* no validated ownership or agency measure exists yet (Cox et al. 2025), so scoring rests on design features, not a psychometric anchor.
7. **Reflection: reasons recorded for choices and for dropped alternatives; the learner sees their own process.** Weight **Medium.**
   - *Anchor:* Schön's reflection-in-action as used by [Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf); self-reflection as an under-measured user-centric benefit — [Cox et al. 2025](https://arxiv.org/html/2505.01601v1).
   - *Why medium:* educationally important but thinly evidenced *within CST*; the CST literature mostly flags it as a gap.
8. **Results worth effort and expressiveness: the student can say what they mean, and the output is usable.** Weight **Medium.**
   - *Anchor:* CSI Results Worth Effort (alpha .925; test-retest 0.695) and Expressiveness (alpha .90; test-retest 0.49) — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf). These were the two that, with Immersion, survived discriminant-validity testing — [Murturi et al. 2025](https://ceur-ws.org/Vol-4074/paper9-7.pdf).
   - *Why:* the most psychometrically robust CSI factors, but they measure outcome satisfaction rather than ideation per se.
9. **Open interchange: ideas leave the tool in usable formats.** Weight **Low–Medium.**
   - *Anchor:* principle 5 — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf).
   - *Why:* consensus principle with no outcome evidence; it matters more for downstream use than for ideation.
10. **Immersion and enjoyment (flow).** Weight **Low.**
    - *Anchor:* CSI Immersion (test-retest 0.38) and Enjoyment (alpha .93, but correlates 0.86–0.92 with Exploration and Collaboration in CFA) — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf); [Murturi et al. 2025](https://ceur-ws.org/Vol-4074/paper9-7.pdf).
    - *Why low:* in the CSI's worked example users of a goal-directed task ranked them least important (counts 1.94 and 1.19 of 5). They are also hard to rate from affordances.
11. **Collaboration.** Weight **Low,** unless the assignment is collaborative.
    - *Anchor:* CSI Collaboration (test-retest 0.24; did not load in factor derivation; N/A guidance) — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf).

**How to weight and validate, following the CSI**
- Set weights by paired comparison. Ask instructors (and, separately, students) the 15-pair question "For this assignment it's most important that the tool lets students…", and publish the resulting counts as weights. Then score = Σ(criterion score × weight) / normaliser, out of 100. — [Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)
- Report sub-scores, never just the total. Report the conditions too: task, user expertise, and which tool features were on.
- Validate convergently: in a pilot, correlate rubric scores with the unaltered CSI subscales (never reworded, per the authors) and with CAT expert ratings or Shah quantity/variety/novelty of the students' ideas. CAT and Shah novelty can disagree — [Miller et al. 2020](https://decode.mit.edu/assets/papers/2020_miller_creat.pdf) — so report both.
- Follow the NSF consensus: no single metric is adequate, and longitudinal classroom deployment (MILC-style) is the recommended validation context — [Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf).

### Inferences
- Roughly 55–60% of the weight should sit on the exploration cluster (criteria 1–3) and the novice-entry cluster (criteria 4–5). This is where both the CST principles and the experimental evidence (Dow; Kulkarni; Terry & Mynatt) concentrate.
- Roughly 25–30% should go to AI gating and reflection (criteria 6–7), whose importance comes from education and the recent generative-AI evidence rather than from the classic CST literature.
- The remainder should go to output and experience factors (criteria 8–11).
- These shares are a judgement, not a validated weighting; the paired-comparison method above is how they should be re-derived empirically.
- Score criteria 1–3 from *observable* behaviour and artefacts, such as counts of alternatives and evidence of comparison, not from self-report. The CSI's Exploration scale is the least internally consistent and least discriminable in the available data.
- A rubric that rewards strict stage completion would conflict with "many paths" and with Terry & Mynatt's critique. Include an explicit criterion that the stages are revisitable and that alternatives are possible inside every stage.

### Gaps
- No instrument validated for *educational* ideation environments was found. Every anchor above was validated with designers, artists or general users, not students writing software specs.
- No validated measure of ownership or agency over AI contributions exists (per Cox et al. 2025). Criterion 6 cannot be psychometrically anchored today.
- The weights above are the researcher's judgement, not derived from data. An empirical paired-comparison exercise with instructors would be needed before treating them as more than provisional.
