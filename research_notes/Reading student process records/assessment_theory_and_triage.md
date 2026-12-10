# Assessment theory and review workflows for turning process data into defensible human judgements

Reading key for every finding below.
Age: **[F]** foundational (pre-2020) · **[R]** recent (2020 – Dec 2026).
Kind: **[T]** theory / argument · **[E]** empirical finding.
How it was checked in this session: **(read)** primary text fetched and read · **(abstract)** abstract or search-result summary only — where a summary drew on several results, the link given is the most likely source and the pairing of quote to link should be confirmed before quoting · **(recalled)** well-known foundational text cited from prior knowledge, link not re-fetched — verify wording before quoting.
Several publishers blocked full-text retrieval (Springer redirects, PMC bot checks, OECD 403); "(abstract)" is therefore common and is a limit of this pass, not of the sources.

---

## 1. Evidence-centered design: from raw log events to observables to claims

### Takeaway
ECD says a log event is not evidence until a written rule turns it into an observable tied to a named claim; it separates *evidence identification* (rules that score one piece of behaviour) from *evidence accumulation* (how scored observations are combined into a statement about the student). The strongest published caution is that most logged behaviour has little evidentiary value and that any process indicator needs its own validity argument — designed in before the data are collected, not read off afterwards.

### Cited Findings

Theory / argument
- [F][T](recalled) ECD's conceptual assessment framework has a student (competency) model — what you want to say about the student; an evidence model with two parts, *evidence rules* that turn a work product into observable variables and a *measurement model* that links observables to student-model variables; and a task model describing the situations that elicit the behaviour. Its delivery architecture has four processes: activity selection, presentation, evidence identification (response processing) and evidence accumulation (summary scoring). — [Mislevy, Almond & Lukas 2003, ETS RR-03-16](https://www.ets.org/Media/Research/pdf/RR-03-16.pdf); [Mislevy, Steinberg & Almond 2003](https://doi.org/10.1207/S15366359MEA0101_02)
- [R][T](read) Stealth assessment restates the chain for log data: actions are "captured in log files", "automatically scored by in-game rubrics" (evidence identification), "then aggregated in real-time by Bayesian networks (or other statistical models)" (evidence accumulation). The authors call moving "from log file data to valid inferences about competency states" "an important yet difficult task". — [Shute & Rahimi 2022, Stealth Assessment primer](https://myweb.fsu.edu/vshute/pdf/SA_Primer.pdf)
- [R][T](read) Goldhammer et al. add two intermediate layers for log data: raw events → *low-level features* (actions: "a behavioral act that occurs at a certain point in time"; states: an assumed sub-process with a start and end event, hence a duration) → *process indicators* (item-level counts, durations or patterns produced by evidence-identification rules) → a latent attribute of the work process. Raw events are often logged for monitoring and debugging and are not inherently meaningful for assessment. — [Goldhammer, Hahnel, Kroehne & Zehner 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][T](read) The same behaviour can be a different action depending on what came before, so identification rules must read an event in its surrounding sequence ("contextualizing"), not count raw events. — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][T](read) Data-driven routes have their own obligations: unsupervised clusters need theory before they can be interpreted, and supervised prediction needs a validated criterion and independent testing of the resulting rule. — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][T](read) Validation follows Kane's argument-based approach (scoring, generalization, explanation, extrapolation, decision inferences); the two threats are construct-irrelevant variance and construct under-representation. Proposed checks: *construct representation* (does a task feature that should evoke the attribute move the indicator?), *nomothetic span* (convergent measures, think-aloud, expected relation to product scores, known-group differences), experimental manipulation, internal structure. — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5); Kane's framework: [Kane 2013](https://doi.org/10.1111/jedm.12000) (recalled)
- [R][T](read) Design recommendations: state the intended interpretation of an indicator before choosing evidence; design the activity space so the target behaviour is elicited and logged completely at the right granularity; focus on salient features in recurring situations; plan validation during design. Title of the paper is the thesis: log data should go "from byproduct to design factor". — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [F][T](recalled) Mislevy, Behrens, DiCerbo & Levy argue that data-mining "discovery" and ECD "design" are complementary: patterns mined from logs only become assessment evidence once placed inside an evidentiary argument. — [Mislevy et al. 2012, JEDM](https://jedm.educationaldatamining.org/index.php/JEDM/article/view/22)

Empirical
- [R][E](abstract) Simulation- and game-based assessment makes students "exhibit a large stream of behaviors, most of which have low evidentiary value"; the hard part is evidence identification — isolating the few with high value. The same group reports practical pitfalls: having to define what counts as an "attempt", and finding that version 1 did not cover the constructs well enough. — [Almond, Shute et al. 2020](https://myweb.fsu.edu/vshute/pdf/marcs2020.pdf); [Almond slides](https://education.umd.edu/media/11333/download)
- [R][E](read) Worked validation example 1 (PIAAC test-taking engagement): three ways of setting a response-time threshold for "disengaged" were compared (a constant number of seconds, visual inspection of the response-time distribution, and the point where proportion correct rises above chance); all performed reasonably, but a constant five-second threshold put many engaged responses in the disengaged group (false positives). Threshold choice changes who is labelled. Sample size not captured in the text retrieved. — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][E](read) Worked example 2 (repeated sourcing in multiple-document comprehension): a "source" button was *added to the task* so that sourcing became observable; repeated sourcing related positively to comprehension scores, not to school grades once comprehension was controlled, and rose with the number of documents and conflicts. The authors call this "initial evidence". — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][E](read) Shute & Rahimi list a dozen stealth assessments (systems thinking, persistence, problem solving, physics, creativity…) and conclude the evidence "suggests that it is valid, reliable, and does support learning", then immediately: "There are, however, many areas to explore regarding the generalizability of this approach." — [Shute & Rahimi 2022](https://myweb.fsu.edu/vshute/pdf/SA_Primer.pdf)
- [R][E](abstract) Rule-based indicators of information-processing styles built for PIAAC web-search tasks under this framework were judged to "have their strengths and weaknesses". — [Hahnel, Kroehne & Goldhammer 2023](https://doaj.org/article/931f63505ec94b3292887efd800b0289)

### Inferences
- A log that records *decisions* at the moment they are made (accept, reword, reject, cut-with-reason, answer) is already "designed evidence" in Goldhammer's sense — the sourcing-button move, applied to authorship. It sits at the *process-indicator* layer by construction, which removes the riskiest step (inferring actions from keystrokes) but not the last one (indicator → claim about the student).
- Rule-based flags and deterministic checks are evidence-*identification* rules. What the tool lacks, in ECD terms, is an explicit evidence-*accumulation* step — and the literature offers two legitimate kinds: a statistical model (Bayesian network, IRT) or a human judgement with a documented rationale (§3). At 30–200 students with no external criterion, the second is the defensible one.
- Each flag is an indicator that needs its own small validity argument: what claim it bears on, what else could produce it (construct-irrelevant variance), and what it cannot see (under-representation).

### Gaps
- I did not re-read Mislevy, Steinberg & Almond (2003), Mislevy et al. (2012) or Mislevy et al.'s 2014 "Psychometric considerations in game-based assessment"; statements about them above are from memory.
- Independent (non-developer) critiques of stealth assessment's validity were not found; the search returned mostly the developers' own papers. I recall the Plants vs. Zombies 2 study (Shute et al. 2016) using a small sample of middle-schoolers with moderate correlations to external problem-solving measures, but could not verify the figures this session.
- No ECD treatment was found of a *decision-level* log (accept/reject of AI drafts, pruned alternatives). The mapping in §9 is constructed, not taken from a published design.

---

## 2. Process and log data in large-scale assessment (PISA, PIAAC, NAEP, ETS keystroke work)

### Takeaway
After fifteen years, the indicators that held up are few, simple and tied to a theory of the task: time-based engagement indicators, a named strategy (vary one thing at a time), and a small number of writing-fluency factors. Their relation to performance is often non-linear or task-dependent, they add little once the product is scored, they generalise poorly across task types, and the programmes themselves release them as research data rather than reporting them to educators.

### Cited Findings

Theory / argument
- [F][T](abstract) Bergner & von Davier review process data in NAEP and propose an ordered five-level scheme for its use, from ignoring process data, through using it as auxiliary information, to modelling the process itself as the outcome. — [Bergner & von Davier 2019, JEBS 44(6)](https://ideas.repec.org/a/sae/jedbes/v44y2019i6p706-732.html)
- [R][T](abstract) NCES describes NAEP process data as "noisy, complex", requiring detailed exploration, with standards "under construction". NAEP process data are a restricted-use research product. — [Sikali, FCSM 2022 slides](https://www.fcsm.gov/assets/files/docs/2022-conference-docs/H1.3_Sikali.pdf); [NAEP process data page](https://www.nationsreportcard.gov/process_data/)
- [F][T](abstract) The OECD's PIAAC log-file report concentrates on timing indicators because they are available for all literacy and numeracy items and "are easy to interpret consistently across different items". — [OECD 2019, Beyond Proficiency](https://www.oecd.org/en/publications/beyond-proficiency_0b1414ed-en/full-report/component-4.html)

Empirical
- [F][E](abstract) PISA 2012 computer-based problem solving: both too much and too little time on task went with weaker performance (an inverted U), and more frequent interventions went with *worse* performance; the effects held after controlling for use of the VOTAT strategy. — [Greiff, Niepel, Scherer & Martin 2016](https://orbilu.uni.lu/handle/10993/26539)
- [F][E](abstract) VOTAT explains a meaningful share of performance differences but is not sufficient: some students apply it and still fail, which motivated n-gram analysis of action sequences to find what else distinguishes them. A recurring complaint is that most published indicators are simple (time on task, intervention frequency) and do not capture meaningful behaviour sequences. — [Stadler, Fischer & Greiff 2019](https://www.frontiersin.org/articles/10.3389/fpsyg.2019.00777)
- [R][E](read) Time on relevant pages may not reflect engagement (a test-taker can sit on a page without working); short response times can be rapid guessing *or* efficient responding. Incomplete or platform-specific logs block feature extraction and replication. — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [F][E](abstract) ETS keystroke work: writing-process features reduce to a few factors (hesitancy, editing, burst span) that predict writing quality, with genre- and task-specific differences. — [Deane 2014, ETS RR](https://www.ets.org/research/policy_research_reports/publications/report/2014/jsei.html)
- [F][E](abstract) Keystroke features differ in stability across sessions; the most stable ones predict human essay scores moderately to strongly, and models generalise better within a genre than across genres. — [Deane & Zhang 2015, ETS RR](https://www.ets.org/research/policy_research_reports/publications/report/2015/junq.html)
- [F][E](abstract) Process features added *little* predictive value over product features for human scores — partly, the authors note, because raters never saw the process. — [Zhang & Deane 2015, ETS RR](https://www.ets.org/research/policy_research_reports/publications/report/2015/junl.html)
- [F][E](abstract) Copy-typing, drafting and editing produce distinct log profiles, so a feature must be read against what the task demanded. — [ETS research memorandum, 2018](https://www.ets.org/research/policy_research_reports/publications/report/2018/jzfj.html)
- [F][E](abstract) In 1,592 high-school students, process features predicted writing scores even after controlling for background-knowledge test scores. — [ETS 2018, Writing Processes in Short Written Responses](https://www.ets.org/research/policy_research_reports/publications/report/2018/jzre.html)
- [R][E](abstract) A 2026 cross-school generalisability study (8,576 documents, 423 middle-schoolers) asks whether keystroke features hold across schools, grades and writing contexts; it is a work-in-progress workshop paper. — [Babalola, Deane, Lynch et al. 2026](https://aclanthology.org/2026.aimecon-wip.46.pdf)

### Inferences
- The indicators that survived share three properties: defined by a rule a person can state, tied to a theory of what a good process looks like on *that* task, and validated against the product. An indicator with none of these (a raw count, a duration) is the kind the literature dropped.
- "More is better" fails repeatedly: more time, more interventions, more actions are not monotonic with quality. Any process count shown to an instructor should not be presented on a scale that implies direction.
- Zhang & Deane's result cuts both ways for a decision log. Process features add little to *predicting the product score* — so they should not be used to re-score the product. Their value is in supporting a *different* claim (who decided, what was considered) that the product cannot support at all.
- None of these programmes reports process indicators to teachers; they publish them to researchers. A classroom tool that shows them to instructors is past what the large-scale literature has validated.

### Gaps
- He & von Davier's n-gram papers on PIAAC problem-solving and Guo et al.'s NAEP/keystroke subgroup studies did not surface in searches and are not summarised here.
- The OECD report page returned 403; its statement above comes from a search summary. No study was found that tested how *educators* interpret process indicators from large-scale assessments.
- Bergner & von Davier's specific cautions on reporting were behind a paywall; only the five-level structure is confirmed.

---

## 3. Programmatic and portfolio assessment: many low-stakes data points into one high-stakes decision

### Takeaway
Programmatic assessment does not compute the decision; it has a small group of people judge an aggregated record, with the stakes proportional to the amount of evidence and extra scrutiny reserved for cases that are unclear. Empirically, reviewers reach similar pass/fail outcomes while reading the record in very different ways, lean on narrative far more than on numbers, anchor on first impressions, and committees spend most of their time on a few flagged learners.

### Cited Findings

Theory / argument
- [F][T](recalled) Core principles: a single data point is never the basis of a pass/fail decision; the stakes of a decision should be proportional to the number and richness of data points behind it; high-stakes decisions are taken by a committee on aggregated, mostly narrative evidence, with intermediate reviews so the outcome is not a surprise to the learner. — [van der Vleuten et al. 2012, Medical Teacher](https://doi.org/10.3109/0142159X.2012.652239)
- [F][T](recalled) Reliability is a matter of sampling, not of standardisation or "objectivity": any method, including subjective judgement, becomes reliable with enough samples across occasions and judges. — [van der Vleuten & Schuwirth 2005, Medical Education](https://doi.org/10.1111/j.1365-2929.2005.02094.x)
- [R][T](abstract) Proportionality stated as: "the stakes of an assessment decision is commensurate with the richness and trustworthiness of the information on which the decision is based"; and "decision reliability comes from synthesizing multiple observations … before coming to a decision". — [programmatic assessment overview, VUMC-hosted](https://vumc.org/faculty/sites/default/files/Assessment/programmatic%20assessment.pdf)
- [F][T](recalled) Driessen et al. proposed judging portfolio decisions by qualitative-research criteria (credibility and dependability: triangulation, prolonged engagement, member checking with the student, an audit trail, a dependability audit by a second party) rather than by a reliability coefficient, with full committee review reserved for cases where mentor, student and first assessor do not agree. — [Driessen et al. 2005](https://research.tue.nl/en/publications/the-use-of-qualitative-research-criteria-for-portfolio-assessment-2/)

Empirical
- [R][E](abstract) Integrative review of 27 empirical studies (10 quantitative, 12 qualitative, 5 mixed): programmatic assessment produced "meaningful triangulation for robust decision-making" and acted as a catalyst for learning; the problems were "overload in assessment information and the associated workload", the counterproductive effect of strict requirements and summative signals, no shared understanding of purpose, and weak interpersonal support. — [Schut et al. 2021, Perspectives on Medical Education](https://pmc.ncbi.nlm.nih.gov/articles/PMC7809087)
- [F][E](read) Think-aloud study, 18 mentor-assessors, three mock portfolios (six assessors each): assessors cycled through acquiring → organising → integrating evidence, formed a preliminary judgement, then looked for confirming or disconfirming data. "Although they reached the same overall judgments, they differed in the way they processed the evidence." Some read the whole portfolio; others relied mainly on the self-evaluation or workplace data and largely ignored the rest. — [Oudkerk Pool, Govaerts, Jaarsma & Driessen 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5882626)
- [F][E](read) Same study: narrative feedback was relied on most; grades were used mainly to confirm an impression formed from narrative. Assessors "were inclined to stick to their initial judgments even when confronted with seemingly disconfirming evidence." Variation came from three sources: assessment beliefs (which evidence is credible), personal performance theories (often diverging from the formal criteria), and inferences about the student from the same evidence. Recommendations: several assessors who substantiate their judgement in writing, group discussion, and portfolios designed to help select and navigate evidence, with captions giving context. — [Oudkerk Pool et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5882626)
- [R][E](read) Quasi-experiment, 7 competence-committee examiners × 4 borderline portfolios (28 assessments), narrative quality manipulated: with high-quality feedback 6 of 7 examiners said there was enough information (mean confidence 81.4); with low-quality feedback only 2 of 7 (confidence 68.6 and 75.7). Quality of narrative (amount and specificity), not quantity of documents, drove perceived saturation. Consistency across sources mattered; inconsistency was a trigger. — [de Jong et al. 2022, BMC Medical Education](https://dx.doi.org/10.1186/s12909-022-03257-2)
- [R][E](read) Same study: each examiner had a stable personal reading pattern that differed from the others'. What made an examiner change approach or dig deeper: a noticeable deviation in performance (one critical feedback entry), thin documentation, little narrative, or sources that disagreed; in the low-quality portfolios some asked for a second opinion or committee discussion. Inter-examiner agreement was not reported; time and proportion read were logged but not quantified. — [de Jong et al. 2022](https://dx.doi.org/10.1186/s12909-022-03257-2)
- [F][E](abstract) Clinical competency committees: interviews with 34 programme directors at 5 institutions found most committees worked to a *problem-identification* model — most time spent on a few residents, others minimally reviewed — rather than a developmental one; a secondary summary puts it at roughly half reviewing every resident and half reviewing only those struggling. — [Hauer et al. 2015, Academic Medicine (UCSF record)](https://meded.ucsf.edu/node/16681); [KeyLIME summary](https://iceblog.royalcollege.ca/keylimepodcast-124-reality-check-how-clinical-competency-committees-really-work)
- [F][E](abstract) Time per learner: a pre-rating method (faculty rate before the meeting, committee reconciles) cut committee deliberation from 25 to 9 minutes per resident (p < 0.001). — [Weill Cornell, "Milestones: a rapid assessment method for the CCC"](https://vivo.weill.cornell.edu/display/pubid28144272)
- [R][E](abstract) Second reviewers reportedly spent a mean 30.4 minutes (SD 11.4) preparing each resident's review, and most committee members in another study said the process did not allow enough time to review the data. Exact source attribution not verified. — [JGME 2023 study of developmental CCC features](https://pmc.ncbi.nlm.nih.gov/articles/PMC10449336)
- [F][E](abstract) Reliability of a single holistic portfolio judgement is modest and rises with assessors: projected 0.77, 0.84 and 0.87 for 2, 3 and 4 assessors per portfolio (0.8 the conventional high-stakes bar, 0.7 "more feasible" in clinical settings). — [Roberts et al. 2014, BMC Medical Education](https://link.springer.com/10.1186/1472-6920-14-197)
- [F][E](abstract) Systematic review of portfolios (30 studies from 1,939 papers): "Moderately good inter-rater reliability was reported and global criteria and discussions among raters were beneficial"; success depended on clear goals, integration with curriculum and assessment, flexible structure and mentoring. — [Driessen et al. 2007, Medical Education](https://read.qxmd.com/read/18045373/portfolios-in-medical-education-why-do-they-meet-with-mixed-success-a-systematic-review)

### Inferences
- The synthesis step in programmatic assessment is a *person writing a short justified judgement over a pre-organised record*. The designer's job is to organise the record so the first thing read is the right thing, because the first impression is the one that sticks (Oudkerk Pool).
- A class teacher is a committee of one. The literature's substitutes for a second assessor are: a written rationale, the student seeing the same record (member checking — Driessen 2005), and an audit trail. A tool where the student sees what the instructor sees and the record is tamper-evident already has two of the three.
- "Triggers" in de Jong map directly onto flags: reviewers do not read more because there is more; they read more when something deviates or sources disagree. A flag earns its place if it marks *inconsistency between sources* (e.g. checks all passed but the reasons are thin), not just a low count.
- Narrative carries the decision. In a design-process log the narrative is the student's own sentences — cut reasons, reasons for taking a start, answers to questions. Those, verbatim, are worth more screen space than any count.
- The problem-identification model is what happens by default under time pressure. The cost recorded in that literature is that unflagged learners get almost no review — which argues for a guaranteed minimum (one defence prompt for everyone) plus a random sample of unflagged records (§5).

### Gaps
- No study quantified *what fraction* of a portfolio reviewers read or how long they took; both think-aloud studies logged behaviour but did not report it numerically.
- Driessen et al. 2005's case numbers and the Ottawa 2020 consensus principles (Heeneman et al. 2021) were not re-read. I recall van der Vleuten & Schuwirth (2005) tabulating reliability against testing time for different methods (oral examination roughly 0.5 at one hour rising to about 0.8 at four), but could not verify the figures.
- All of this evidence is from medical/health education with trained assessors and multi-month records; transfer to a single instructor grading a two-week design assignment is an assumption.

---

## 4. Process mining, sequence mining and epistemic network analysis on educational logs

### Takeaway
Event logs can be reduced to process variants or scored for conformance to a reference path, but the education literature is tool-driven, largely unvalidated, and has not shown that teachers can read the resulting models. Clustering students first makes the models smaller and more readable; nothing found shows that a per-student "deviation from the ideal process" is interpretable or fair as an assessment indicator.

### Cited Findings

Theory / argument
- [F][T](recalled) Process mining has three tasks — discovery (derive a model from a log), conformance checking (compare a log with a model) and enhancement — and distinguishes structured "lasagna" from unstructured "spaghetti" processes, the latter producing unreadable discovered models. — [van der Aalst 2016, Process Mining: Data Science in Action](https://doi.org/10.1007/978-3-662-49851-4)
- [F][T](recalled) Epistemic network analysis models the *co-occurrence of coded elements* within a moving window of discourse and compares individuals or groups as weighted networks; it requires data that have first been coded, and its validity rests on the coding. — [Shaffer, Collier & Ruis 2016, Journal of Learning Analytics](https://doi.org/10.18608/jla.2016.33.3)
- [F][T](abstract) The standard reference for the field is Bogarín, Cerezo & Romero's 2018 survey of educational process mining. — [Bogarín, Cerezo & Romero 2018, WIREs DMKD](https://doi.org/10.1002/widm.1230)

Empirical
- [R][E](read) Systematic review of 28 studies (2018 – early 2025): discovery dominates (~80% of studies); conformance checking appears in ~36%, enhancement in 4%, prediction in 8%. Most-used algorithms: Inductive Miner (22%), Heuristic Miner (17%), Fuzzy Miner (11%). Logs are Moodle (~40%), other LMSs (~28%), institutional information systems (~28%), IDE logs (~4%). — [Semler et al. 2025, Frontiers in Education](https://www.frontiersin.org/articles/10.3389/feduc.2025.1543761/full)
- [R][E](read) Same review: "the choice of mining technique appears to be driven by tool availability" — "tool-driven rather than question-driven analysis". About 33% of studies had no clear validation strategy, 33% re-ran on the same dataset, 28% validated against literature only, 6% used descriptive statistics only. Most were short, single-institution and exploratory. No standard method; only two named one. — [Semler et al. 2025](https://www.frontiersin.org/articles/10.3389/feduc.2025.1543761/full)
- [R][E](read) Same review: "the actual behavior of students tend to be more complex than models can capture"; LMS logs "often omit crucial metadata like user roles, assessment outcomes, and instructional design contexts"; one case was criticised as "Event-level only; no deeper behavioral insights". It calls for "the design of interpretable models that maintain transparency for educators" as *future* work. A handful of studies checked conformance to an "ideal model" or matched traces to "optimal trajectories". (The paper is internally inconsistent on its own counts and date range.) — [Semler et al. 2025](https://www.frontiersin.org/articles/10.3389/feduc.2025.1543761/full)
- [F][E](abstract) Clustering students before discovery was proposed to improve "both the performance and comprehensibility of the models obtained"; the group's later work measures comprehensibility as model *size*. — [Bogarín, Romero, Cerezo & Sánchez-Santillán 2014, LAK](https://unpaywall.org/10.1145%2F2567574.2567604); [Bogarín thesis summary](https://www.uco.es/kdis/research/theses/thesis-abogarin/)
- [R][E](abstract) A 2024 systematic review of process mining for curricular analysis lists as open challenges standardisation, better integration of process and data mining, and "improved tools for educational stakeholders". — [Calegari & Delgado 2024](https://arxiv.org/html/2409.09204v2)
- [R][E](abstract) ENA researchers warrant their coding with inter-rater statistics (kappa, Shaffer's rho); proponents themselves say ENA "needs to be further explored in collaborative contexts with researchers and participants" to establish its affordances and limits. — [ENA methods chapter 2023](https://link.springer.com/chapter/10.1007/978-3-031-31726-2_9)

### Inferences
- A sheet with six ordered stages and a fixed vocabulary of event types is a "lasagna" process: a discovered model would mostly rediscover the stage order. The informative variation is not *control flow* but *what was decided and by whom* — which process mining does not represent.
- Conformance to a reference process converts "did it differently" into "did it wrong". With no validated reference path for design thinking, a deviation score would be a norm-referenced indicator dressed as criterion-referenced. The literature gives no warrant for it.
- A small set of named *variants* (e.g. "wrote own, then asked"; "asked first, then reworded"; "took as written") is the most that this literature supports, and only as a descriptive grouping for the instructor's orientation — Goldhammer's rule applies: clusters need theory before interpretation.
- ENA's idea — which things co-occur — has a cheap deterministic analogue in a decision log (e.g. does a cut come with a cost named on the surviving alternative?). That is a rule, not a network, and is easier to defend.

### Gaps
- No study was found that tested whether teachers correctly interpret discovered process models, conformance scores or ENA graphs. This is an absence in the searches run, not proof none exists.
- The full text of Bogarín et al. 2018 was not read; the "spaghetti model" problem is attributed here to van der Aalst from memory.
- Nothing was found applying process mining to logs of 100–400 *decision-level* events; published logs are click-level LMS traces.

---

## 5. Triage and attention allocation: exception-based, risk-based and sample-based review

### Takeaway
The mature review professions combine three selections, not one: look at everything cheaply, look at all high-risk items closely, and sample the rest — escalating when the sample disagrees. Flag-only review fails in two documented ways: most flags get dismissed when they fire too often, and at low base rates most flags are wrong; a flag is defensible only as a reason to look.

### Cited Findings

Theory / argument
- [F][T](abstract) Auditing standards name three ways to select items: "Selecting all items (100% examination)", "Selecting specific items", and audit sampling. — [FRC Thematic Review: Audit Sampling](https://www.frc.org.uk/documents/6618/Thematic_Review_Audit_Sampling.pdf)
- [F][T](abstract) ISA 530: statistical sampling means "random selection of the sample items and the use of probability theory to evaluate sample results, including measurement of sampling risk"; sample size must reduce sampling risk "to an acceptably low level"; the auditor sets a *tolerable rate of deviation* in advance; *non-sampling risk* is reaching a wrong conclusion for reasons unrelated to sampling; a deviation may be treated as an *anomaly* only with a high degree of certainty that it is not representative, after additional procedures. — [ISA 530 (IAASA edition)](https://iaasa.ie/wp-content/uploads/2022/11/ISA-530_Oct_2022.pdf)
- [F][T](read) Exam-board moderation is sample-then-escalate: the moderator reviews a sample from each centre; if marks agree "within a specified tolerance" the centre's marks stand and nothing further is done; any disagreement outside tolerance triggers a further sample; consistent differences lead to an adjustment applied to *all* candidates from the centre (by regression, preserving rank order); inconsistent marking can mean every script is re-marked. Some boards allow one script per sample to be declared an outlier. "The purpose of moderation … is not to remark individual scripts, but rather to align standards." — [Cuff 2017, Ofqual](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/633231/Ofqual-17-6252-Moderation_Report__Cuff__2017_.pdf)
- [F][T](abstract) Samples must represent the range of attainment in the centre; size is set by cohort size; a difference inside tolerance is "a legitimate variation in judgement". — [Gill, Cambridge Assessment](https://www.cambridgeassessment.org.uk/Images/465779-the-moderation-of-coursework-and-controlled-assessment-a-summary.pdf); [Pearson](https://qualifications.pearson.com/content/dam/pdf/Support/coursework-moderation-of-internal-components-and-mark-adjustments.pdf); [AQA](https://store.aqa.org.uk/admin/library/AQA-MODERATION.PDF)

Empirical
- [F][E](read) How moderators actually judge (think-aloud and interviews, 10 moderators, 4 boards): before reading they form expectations from the centre's marks, rank order and teacher comments; they form first impressions from surface features (title, length of sections, spelling); then compare with the mark scheme and earlier scripts. Identified risks: "an increased likelihood of agreement with centres' original marks (confirmatory bias)" and bias from non-anonymised information. — [Cuff 2017, Ofqual](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/633231/Ofqual-17-6252-Moderation_Report__Cuff__2017_.pdf)
- [F][E](recalled) Drug-safety alerts in order-entry systems are overridden in 49–96% of cases. — [van der Sijs et al. 2006, JAMIA](https://doi.org/10.1197/jamia.M1809)
- [R][E](abstract) Systematic review of 23 studies of medication alerts: average override rates ranged from 46.2% to 96.2%. — [JMIR Medical Informatics 2020](https://medinform.jmir.org/2020/7/e15653/)
- [R][E](abstract) A 2025 meta-analysis preprint puts the pooled override rate for drug–drug interaction alerts at 79.8% (95% CI 73.0–86.7; studies 55.4–95.7%), with the share of overrides judged inappropriate ranging from 3.2% to over 90%. Not yet peer reviewed. — [O'Sullivan et al. 2025 preprint](https://preprints.jmir.org/preprint/88578)
- [R][E](abstract) A 2026 review of systematic reviews found only one article that gave an operational definition of alert fatigue; quantity, override rate and acceptance rate are the usual metrics and are not consistently defined. A high override rate alone does not establish fatigue. — [Ray, Wilson et al. 2026](https://www.metrohealth.org/globalassets/metrohealth-documents/population-health-research-institute/ray-wilson-et-al-2026-alert-fatigue-systematic-review.pdf)
- [F][E](abstract) The most successful way to reduce alert fatigue was role tailoring — showing different alerts to different roles. — [Hussain et al. 2019, JAMIA](https://pmc.ncbi.nlm.nih.gov/articles/PMC6748819)
- [R][E](abstract) AI-writing detectors as a base-rate case: a vendor states about 1% document-level and 4% sentence-level false positives and advises against using the score alone to accuse; independent tests report false-positive rates from 0.05% to 68.6%, and an average of 61.3% on essays by non-native English writers. Guidance: a score "can justify a closer look, never a verdict", and an institution should publish its assumed false-positive rate and read it against its own volumes. — [HEPI 2026](https://www.hepi.ac.uk/2026/08/27/ai-detectors-and-the-fairness-gap-read-the-evidence-before-you-trust-the-score/); [Liang et al. 2023, Patterns](https://doi.org/10.1016/j.patter.2023.100779); [Bloomberg 2024](https://www.cs.utexas.edu/~pstone/Courses/309fall24/preclass/readings/week13__Do_AI_Detectors_Work__Students_Face_False_Cheating_Accusations___Bloomberg.pdf)
- [R][E](abstract) An at-risk-student model tuned so that it flags 15% of students at 84% precision and 35% recall is presented as a list "instructors can manage within normal teaching duties" — an explicit trade of recall for a short, mostly-correct list. A modelling paper, not a study of instructor behaviour. — [MDPI Big Data and Cognitive Computing 2025](https://www.mdpi.com/2504-2289/9/11/297)

### Inferences
- The audit template transfers cleanly: (a) *all items* — deterministic checks and the one-line summary on every sheet; (b) *specific items* — every sheet with a look-level flag, read closely; (c) *a random sample* of unflagged sheets, read to the same depth. Only (c) tells the instructor how much the flags miss, and only (c) stops a rule-based flag set from being learned and avoided. Results from (b) say nothing about the unflagged population.
- Moderation adds the escalation rule: if the sampled unflagged sheets turn up problems beyond a tolerance set in advance, widen the sample rather than adjust individual cases.
- Base-rate arithmetic (mine, illustrative): if 10% of sheets warrant a conversation and a flag catches 80% of them while firing on 20% of the rest, 31% of flagged sheets are true cases; tighten the false-alarm rate to 5% and it is 64%. With eight flags OR-ed together the false-alarm rates roughly add, so the set is noisier than any one flag. A flag threshold should be chosen from the flag *load* an instructor can clear (the 15%-of-class figure above is one published operating point) and the precision that load implies, not from a target recall.
- The 50–96% override figures say what happens to flags that fire constantly: they stop being read. Two severity tiers (look / note) with the lower tier collapsed by default is the role-tailoring remedy applied to one reader.
- Cuff's finding is a warning about the summary itself: a reviewer who sees the system's verdict first tends to confirm it. A summary line shown before the evidence acts as the "centre's mark".

### Gaps
- No empirical study was found of how instructors respond to false-positive flags in learning-analytics or academic-integrity tools (override or ignore rates). The clinical figures are an analogy.
- ISA 500's wording that results from "specific items" cannot be projected to the population is recalled, not confirmed in this session; ISA 530's sample-size tables were not read.
- No published optimum for moderation sample size or tolerance was found; Ofqual's own blog says whether moderation or marking is more consistent is still being studied ([Ofqual blog 2019](https://ofqual.blog.gov.uk/2019/03/05/14572/)).

---

## 6. Oral defence, viva and interactive oral as the interpretive step

### Takeaway
A short oral on the student's own work measures something the artifact does not: in the largest recent study the oral score was uncorrelated with code quality yet tracked overall academic standing, and about a third of students whose programs passed tests struggled to explain them. But unstructured vivas are unreliable, a few questions cannot generalise far, and the evidence on human-run orals in computing is mostly experience reports with no inter-rater figures.

### Cited Findings

Theory / argument
- [R][T](recalled) Interactive orals are framed as authentic assessment — an unscripted, scenario-based professional conversation — that protects integrity because the performance cannot be outsourced; the original evidence was largely student and staff perception in one course. — [Sotiriadou, Logan, Daly & Guest 2020, Studies in Higher Education](https://doi.org/10.1080/03075079.2019.1582015)

Empirical — discrimination
- [R][E](read) 247 students, operating-systems course, 546 sittings of a 16-minute text dialogue in which an AI examiner asks three questions "tied to specific lines" of the student's own submission: oral score vs code-quality score ρ = −0.073 (95% CI −0.205 to 0.063, n = 216); oral vs degree GPA ρ = 0.419 (0.294–0.523, n = 214); mean of two orals vs GPA ρ = 0.468 (n = 210). Code quality vs GPA was near zero on every exercise, and automated tests were at ceiling (98.8% and 99.4% of students ≥ 90). — [Explain Your Code: AI-Based Examination at Class Scale, arXiv 2611.26836 (Nov 2026)](https://arxiv.org/abs/2611.26836)
- [R][E](read) Same paper's limits: "We do not claim that these grades are validated against human examiners"; oral scores were compressed on one exercise (median 88; 43.5% ≥ 90); among 58 retakes the median change was +11 points, which cannot separate learning from regression to the mean; five appeals about the oral were upheld. — [arXiv 2611.26836](https://arxiv.org/html/2611.26836)
- [R][E](abstract) "About a third" of introductory students whose programs passed automated tests struggled to explain their own code (Lehtinen et al. 2021, as cited). — [arXiv 2611.26836](https://arxiv.org/html/2611.26836)
- [R][E](abstract) CS1 with weekly TA-run code-review interviews (reported as 15 minutes each) and generative AI allowed: no statistically significant change in average exam scores against earlier semesters, although keystroke logs showed a significant rise in pasted characters. — [Fowles, Falor, Bhattarai, Edwards & Poulsen 2026, arXiv 2605.21374](https://arxiv.org/abs/2605.21374)

Empirical — time and cost
- [R][E](abstract) 628 students, 21 staff, two five-minute orals each: about 180 staff hours (Ellis et al. 2026, as cited). — [arXiv 2611.26836](https://arxiv.org/html/2611.26836)
- [R][E](read) Code interviews in a 200+ student Python course: five-minute slots inside a 50-minute section, three TAs per ~30 students; time pressure cut questions from three to two to one over the term. Question types: trace a test case through your code, compare approaches, name an alternative, find a bug (in a staff solution), write code for an isomorphic problem. Four-level rubric; Winter 76% Exemplary / 24% Satisfactory, Spring 30% / 63% / 7% Approaching. No inter-rater reliability, no correlation with other scores, no staff hours reported; triple staffing "is not sustainable in the long term". Students reported stress, difficulty for non-native English speakers, and some "pretend" to follow in group interviews. — [Kannam et al., Code Interviews, arXiv 2410.01010](https://arxiv.org/html/2410.01010v2)
- [R][E](abstract) Interactive-oral practice guidance converges on about 15 minutes per student including marking: 10–15 minutes plus 5–10 to mark; 20 minutes when starting out, 15 with experience; no more than about 20 a day; cap individual orals at 20 minutes to limit assessor fatigue. — [University of Sydney](https://educational-innovation.sydney.edu.au/teaching@sydney/five-myths-about-interactive-oral-assessments-and-how-to-get-started/); [Melbourne CSHE](https://melbourne-cshe.unimelb.edu.au/resources/topics/assessment-and-feedback/specific-help/implementing-interactive-oral-assessments); [DCU user guide](https://www.dcu.ie/sites/default/files/inline-files/interactive-oral-io-user-guide.pdf); [University of Melbourne](https://www.unimelb.edu.au/tli/lda/assessment-feedback/interactive-oral-assessment-ioa)

Empirical — reliability
- [R][E](abstract) Systematic review and meta-analysis in health-professions education: structured vivas showed Cronbach's alpha around 0.80 and 0.75 against about 0.50 for traditional unstructured vivas; traditional vivas are described as having low inter-rater and inter-case reliability and inconsistent marking. Heterogeneity was very high (I² = 93.5% in the acceptability analysis). — [BMC Medical Education 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10369684/)
- [F][E](abstract) Generalisability study of a clinical-reasoning viva: G = 0.53 as run; 18 stations would be needed to reach 0.80. — [Osteopathy viva G-study, 2017](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5318234/)
- [R][E](abstract) A 2025 comparison found a hybrid (part structured, part free) viva had higher inter-examiner consistency than either pure format. — [BMC Medical Education 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12139079/)
- [R][E](abstract) An AI voice examiner trialled on cohorts of 36 and 37 "graded more strictly than human evaluators"; after a consultation step about 60% of ratings were within one point and 29% matched exactly (Ipeirotis & Rizakos 2026, as cited). — [arXiv 2611.26836](https://arxiv.org/html/2611.26836)

### Inferences
- The near-zero oral–artifact correlation is the empirical case for keeping the defence as a *separate line* of evidence rather than folding it into the page score: it is measuring a different thing.
- Three to five prompts is far below what the G-study literature needs for a reliable individual score (18 stations for 0.80). A three-level mark on three prompts supports a coarse statement — "could explain their own sheet / could with help / could not" — and nothing finer. It should carry few points and be labelled as the instructor's judgement.
- What raises reliability in the viva literature is structure: the same question template for everyone, written before the conversation, with a fixed outcome scale. Deterministic prompts generated from the student's own record are structured in exactly that sense; the hybrid finding supports allowing one free follow-up.
- Targeting works at the level of specific lines (2611.26836) and of traces/alternatives on the student's own code (Kannam). The analogue for a decision log is to quote the specific decision and ask for the trace or the alternative.
- Cost arithmetic (mine): Ellis's figures come to about 8.6 staff-minutes per five-minute oral once overhead is counted. At that rate one prompt each for 200 students is roughly 29 staff hours; for 30 students, about 4.
- Oral performance carries construct-irrelevant variance from language and anxiety (reported by students in Kannam). "With help" as a middle outcome is a reasonable guard; a failed defence should prompt a second look, not stand alone.

### Gaps
- No inter-rater reliability figure was found for *human-run* short oral checks in computing courses; every CS source either omits it or is AI-run. The oral–GPA correlations above come from an AI examiner and a non-randomised design.
- Sotiriadou et al.'s paper was not re-read; no reliability or discrimination study of interactive orals as such was found — only timing guidance.
- "Explain in plain English" question research was not retrieved.
- No study compares questions generated from a student's *process record* with questions generated from the artifact.

---

## 7. Reliability of human judgement over process portfolios; comparative judgement

### Takeaway
One rater scoring a process portfolio holistically lands around 0.6; two raters, analytic criteria, and discussion each help, and assessor experience matters more than the rubric. Comparative judgement reaches high internal reliability (median 0.91) but its headline statistic overstates inter-rater agreement, it needs about ten or more comparisons per item, and it yields a rank order — not a criterion-referenced judgement about one student.

### Cited Findings

Theory / argument
- [F][T](recalled) Pollitt presented adaptive comparative judgement as more reliable than marking for holistic work such as design portfolios, reporting very high scale-separation reliabilities. — [Pollitt 2012, Assessment in Education](https://doi.org/10.1080/0969594X.2012.665354)
- [R][T](abstract) Critics question the view that comparative judgement is intrinsically valid merely because experts judge, and whether scale-separation reliability can be treated as equivalent to Cronbach's alpha. — [Kelly, Richardson & Isaacs 2022](https://discovery.ucl.ac.uk/10160817/1/Kelly%20et%20al.%202022.pdf)

Empirical
- [R][E](read) Meta-analysis of 101 comparative-judgement sessions from 41 papers (76% from education): scale-separation reliability median 0.91 (range 0.51–0.99); split-halves inter-rater reliability median 0.79 (range 0.26–0.99). SSR exceeded 0.7 in 96 sessions, split-halves in only 68. The number of comparisons per item was the main predictor (about 28% of variance). Adaptive pairing inflates SSR, so adaptive sessions were excluded from the reliability modelling. Recommended: at least ten comparisons per item and an SSR threshold of 0.8 rather than 0.7; even then about 9% of datasets had split-halves below 0.7. Median 42 comparisons per judge; time per judgement not reported; validity not evaluated. — [Kinnear, Jones & Davies 2025, Behavior Research Methods](https://pmc.ncbi.nlm.nih.gov/articles/PMC12246014/)
- [R][E](abstract) An independent analysis argues SSR may overestimate reliability, casting doubt on the claim that comparative judgement is more reliable than marking. — [Frontiers in Education 2021, On the Bias and Stability of the Results of Comparative Judgment](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.788202/epub)
- [R][E](abstract) Adaptive comparative judgement on design-and-technology portfolios (357 portfolios, 17 schools) was re-examined in 2022 in response to the technical challenge that adaptivity inflates reliability. — [Int. J. Technology and Design Education 2022](https://link.springer.com/article/10.1007/s10798-021-09654-w)
- [F][E](abstract) Single-assessor portfolio reliability implied by Roberts et al. is below 0.77 (the two-assessor projection); three assessors are needed to pass 0.8. — [Roberts et al. 2014](https://link.springer.com/10.1186/1472-6920-14-197)
- [F][E](abstract) Rubrics support more consistent scoring, particularly when agreement is counted across adjacent levels rather than exact scores; the review literature has focused on rater agreement more than on whether the rubric captures the right thing. — [Jonsson & Svingby 2007, Educational Research Review](https://doi.org/10.1016/j.edurev.2007.05.002)
- [R][E](abstract) Teachers grading with analytic criteria agreed more than with a holistic model: 66% vs 46% exact agreement, kappa 0.60 vs 0.41. Source attribution from a search summary; verify. — [Jönsson, Balan & Hartell 2021, Assessment in Education](https://doi.org/10.1080/0969594X.2021.1884041)
- [R][E](abstract) A 2026 study concludes that "the experience of the assessor, rather than the specific scoring rubric or guidance provided, is the primary factor in determining the reliability of the grade awarded". — [Frontiers in Education 2026](https://eprints.whiterose.ac.uk/id/eprint/240546/1/feduc-11-1729644.pdf)
- [F][E](abstract) An Engineering Design Process Portfolio Scoring Rubric (four components of three elements each) reported inter-rater reliability as intraclass correlations with confidence intervals because the sample was small; published engineers'-notebook rubrics score each design stage on three levels and report no reliability statistic. — [EDPPSR, ASEE](https://peer.asee.org/the-engineering-design-process-portfolio-scoring-rubric-edppsr-initial-validity-and-reliability-fundamental); [Kelley 2013 notebook rubric](https://www.purdue.edu/trails/wp-content/uploads/2019/06/22.Engineer_s_notebook_Rubric_Kelley_2013.pdf)

### Inferences
- Deterministic checks sidestep the rater-agreement problem for everything that can be stated as a rule on the artifact; the human judgement that remains is small and should be kept on a coarse scale, where adjacent-level agreement is high.
- Comparative judgement does not fit this use: it needs many judges or many passes (ten comparisons per sheet across a class of 100 is on the order of 500–1,000 paired readings, depending on how a comparison is counted), gives a rank rather than a statement about a student, and its reliability figure overstates agreement. It could serve one narrow purpose — calibrating what a "thin" reason looks like across a class — but nothing found tests that.
- A lone instructor cannot be double-marked. The evidence favours the cheaper substitutes: analytic criteria, a written reason for any override, and the record open to the student.

### Gaps
- Jonsson & Svingby's actual agreement ranges were not retrieved, and Driessen et al. 2007's average coefficient is unconfirmed (a secondary source gives 0.63 for portfolio inter-rater reliability but does not clearly attribute it).
- No inter-rater study was found for rubric-scored *design logbooks* or decision records specifically; the EDPPSR's ICC values were not retrieved.
- No comparative-judgement study on process records (as opposed to finished work) was found.

---

## 8. The minimum sufficient summary

### Takeaway
No source gives a number, but four literatures point the same way: judges settle early on a few cues, lean on narrative, read further only when something deviates or sources conflict, and are no more accurate for seeing more. The defensible minimum is a handful of rule-defined indicators the reader can interpret the same way on every case, the learner's own words for the decisions that matter, and a visible route to the underlying evidence.

### Cited Findings

Theory / argument
- [F][T](recalled) Simple unit-weighted linear combinations of a few relevant cues predict outcomes as well as or better than expert holistic judgement over the full case file; the expert's contribution is choosing the cues, not weighting them. — [Dawes 1979, American Psychologist](https://doi.org/10.1037/0003-066X.34.7.571)
- [R][T](abstract) Saturation in programmatic assessment is defined as the point where a further data point "does not add important information to the assessor"; programmes typically set a minimum number of data points rather than a sufficient one. — [de Jong et al. 2022](https://dx.doi.org/10.1186/s12909-022-03257-2)

Empirical
- [R][E](read) Perceived saturation followed the *quality and specificity* of narrative, not the count of documents; with thin narrative, 5 of 7 examiners said there was not enough to decide. — [de Jong et al. 2022](https://dx.doi.org/10.1186/s12909-022-03257-2)
- [F][E](read) Assessors who read the whole portfolio and assessors who read a fraction reached the same overall judgement; final judgements were "more detailed" than preliminary ones but not substantially different. — [Oudkerk Pool et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5882626)
- [R][E](abstract) The most-reported obstacle in programmatic assessment is "overload in assessment information and the associated workload". — [Schut et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7809087)
- [F][E](abstract) Process features added little predictive value once product features were in the model. — [Zhang & Deane 2015](https://www.ets.org/research/policy_research_reports/publications/report/2015/junl.html)
- [F][E](abstract) PIAAC's log-file reporting kept to timing indicators because they are available on every item and "easy to interpret consistently across different items". — [OECD 2019](https://www.oecd.org/en/publications/beyond-proficiency_0b1414ed-en/full-report/component-4.html)
- [F][E](abstract) Most logged behaviour has low evidentiary value; the work is isolating the little that has high value. — [Almond, Shute et al. 2020](https://myweb.fsu.edu/vshute/pdf/marcs2020.pdf)
- [F][E](abstract) Pre-rating before a committee meeting cut deliberation from 25 to 9 minutes per learner. — [Weill Cornell CCC study](https://vivo.weill.cornell.edu/display/pubid28144272)

### Inferences
- A candidate minimum, assembled from the above: (1) the product verdict (checks met / not); (2) one authorship line — how many commitments were the student's own, reworded, or taken as written; (3) exceptions only — flags, each linked to the events behind it; (4) the student's own sentences for the few decisions that carry weight (cut reasons, reasons for taking a draft, answers); (5) the defence outcome. Everything else — ledger, replay — on demand.
- The test for adding an indicator is PIAAC's: can it be read the same way on every sheet? Counts that depend on project type, assignment length or how talkative the student is fail it.
- Because first impressions stick, the *order* of the summary is itself a design decision with validity consequences: lead with what the student wrote, not with what the system concluded.
- A few cues with equal weight (Dawes) argues against any composite "process score": show the cues, let the human combine them, record the rationale.

### Gaps
- No experiment was found that varies the *number* of indicators shown to a grader and measures decision quality or time. Dawes is about predicting a criterion, which classroom design-process judgement does not have.
- Teacher-dashboard studies on how many indicators teachers use were out of scope for this pass and not searched.

---

## 9. A candidate claims → evidence map for a decision-level design-process log

### Takeaway
Built from the literatures above, not taken from any one source: six claims a decision log can support, each with its observable, its identification rule, what could falsely produce it, and who accumulates it. Only the first is fully settled by rule; one — understanding — is not inferable from the log at all and belongs to the oral defence.

### Cited Findings
- [R][T](read) The map's columns follow Goldhammer et al.'s chain (event → feature → indicator → attribute) and their two threats (construct-irrelevant variance, under-representation). — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [F][T](recalled) Accumulation by a person over triangulated sources, with stakes proportional to evidence, follows programmatic assessment. — [van der Vleuten et al. 2012](https://doi.org/10.3109/0142159X.2012.652239)
- [R][E](read) The separation of "what was produced" from "can explain it" rests on the near-zero correlation between oral score and artifact quality. — [arXiv 2611.26836](https://arxiv.org/abs/2611.26836)
- [F][E](read) Putting the student's own sentences in front of the reader rests on assessors' reliance on narrative over numbers. — [Oudkerk Pool et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5882626)

### Inferences

| # | Claim about the student | Observable in the log (designed evidence) | Identification rule (deterministic) | What else could produce it / what it cannot see | Accumulated by | Status in the literature |
|---|---|---|---|---|---|---|
| 1 | The spec meets the stated standard | Ink on the living line at hand-in | The pass/fail checks | Checks reward presence, not quality; a wrong expected output passes | Rule (sum of points) | Product scoring — the settled case (§1, §7) |
| 2 | The commitments are the student's own decisions | Per decision: written by student / AI draft reworded / AI draft inked as written; which move drafted it; hold time | Share and count by category; list of those taken as written | Text typed or pasted from outside counts as the student's (under-representation); rewording can be cosmetic; dictation inked as written is the student's idea | Instructor, reading the list — not a ratio threshold | Designed provenance, analogous to the sourcing button (§1). No published validation |
| 3 | The student weighed alternatives and chose for a reason | Forks holding real content; cut events with reasons; regrafts; costs named on each alternative | ≥2 alternatives with an approach each; every cut has a reason; flag short reasons | Branches made to satisfy the check; reason length is a surface feature (§5, Cuff); one-clause reasons can be excellent | Instructor reads the reasons verbatim (narrative, §3) | Structure by rule; *quality* of reasoning is human judgement only |
| 4 | The student followed through on what they committed to | Child marks (cost, "done when", example, guard) authored by the student under each parent | Coverage counts on the artifact | Formulaic children | Rule | Product scoring |
| 5 | The student responded to challenge | Skeptic questions inked vs rubbed out; answers to them; answers to the coding agent's questions | Open-question count; rubbed-out-unanswered count; short-answer flag | Rubbing out a poor question is good judgement; short answers can be complete | Instructor, sampled | Indicator needs a validity argument; direction is ambiguous (§2) |
| 6 | The student understands what is on their sheet | **Not in the log** | — | — | Oral defence, prompts targeted at decisions taken as written, thin reasons and starts; coarse 3-level mark | Oral measures something the artifact does not (§6); 3–5 prompts support only a coarse statement |
| — | *Descriptive only, never evaluative:* help asked for, pacing, sessions, paste size | Help asks by rung; session boundaries; fast-ink runs; large paste | Counts, shown without direction | Help-seeking is not a deficit; timing is ambiguous in both directions (§2) | Not accumulated; a prompt for conversation at most | Timing/engagement indicators are the most-cautioned category |

How the layers combine (programmatic logic, §3 and §5):
- Every sheet: claims 1 and 4 by rule; one authorship line for claim 2; one defence prompt.
- Specific items: any look-level flag → the instructor reads the linked reasons and asks three prompts.
- Random sample of unflagged sheets read to the same depth, with a tolerance set beforehand; widen if exceeded.
- The grade is the instructor's, with a written reason wherever it departs from the checks; the student sees the same record.

### Gaps
- None of the rows for claims 2, 3 and 5 has been validated against any external measure; Goldhammer's checks (known-groups, relation to product, think-aloud) have not been run on a log of this kind anywhere I could find.
- Whether instructors read the list of taken-as-written decisions or only the ratio is untested.

---

## 10. Inference types the literature warns against

### Takeaway
Fourteen inferences recur as warnings across the sources; each is tempting with a decision log and each has a specific citation behind the warning.

### Cited Findings
1. **Process indicator → competence, without a validity argument for that indicator.** [R][T](read) — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
2. **Speed or time → engagement, effort or misconduct.** Time on page need not be work; fast can be guessing or fluency; the threshold chosen changes who is labelled. [R][E](read) — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
3. **More activity → better process.** Time on task was inverted-U and intervention frequency negatively related to performance. [F][E](abstract) — [Greiff et al. 2016](https://orbilu.uni.lu/handle/10993/26539)
4. **Every logged behaviour is evidence.** Most has low evidentiary value. [R][E](abstract) — [Almond, Shute et al. 2020](https://myweb.fsu.edu/vshute/pdf/marcs2020.pdf)
5. **Absence from the log → absence of the behaviour.** Incomplete logs and behaviour outside the instrumented space are under-representation. [R][T](read) — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
6. **An indicator validated on one task or genre means the same on another.** [F][E](abstract) — [Deane & Zhang 2015](https://www.ets.org/research/policy_research_reports/publications/report/2015/junq.html); [Shute & Rahimi 2022](https://myweb.fsu.edu/vshute/pdf/SA_Primer.pdf) (read)
7. **Process features improve the score of the product.** They add little over product features. [F][E](abstract) — [Zhang & Deane 2015](https://www.ets.org/research/policy_research_reports/publications/report/2015/junl.html)
8. **A discovered cluster or process variant is a kind of student.** Clusters need theory; a third of process-mining studies have no validation. [R](read) — [Goldhammer et al. 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5); [Semler et al. 2025](https://www.frontiersin.org/articles/10.3389/feduc.2025.1543761/full)
9. **Deviation from a reference process → deficiency.** Student behaviour is "more complex than models can capture". [R][E](read) — [Semler et al. 2025](https://www.frontiersin.org/articles/10.3389/feduc.2025.1543761/full)
10. **One data point → a high-stakes decision.** [F][T](recalled) — [van der Vleuten et al. 2012](https://doi.org/10.3109/0142159X.2012.652239)
11. **A flag → a verdict.** At low base rates most flags are false; a score "can justify a closer look, never a verdict"; error rates differ sharply by group (61.3% false positives for non-native writers). [R][E](abstract) — [HEPI 2026](https://www.hepi.ac.uk/2026/08/27/ai-detectors-and-the-fairness-gap-read-the-evidence-before-you-trust-the-score/); [Liang et al. 2023](https://doi.org/10.1016/j.patter.2023.100779)
12. **A flag that fires often is still being read.** Override rates of 46–96%. [R][E](abstract) — [JMIR Medical Informatics 2020](https://medinform.jmir.org/2020/7/e15653/)
13. **The reviewer's judgement is independent of the summary shown first.** Assessors keep initial judgements against disconfirming evidence; moderators drift toward the marks they are shown; surface features set first impressions. [F][E](read) — [Oudkerk Pool et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5882626); [Cuff 2017](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/633231/Ofqual-17-6252-Moderation_Report__Cuff__2017_.pdf)
14. **A short oral → a precise measure of understanding.** Unstructured vivas ≈ 0.50; G = 0.53 with 18 stations needed for 0.80; language and anxiety intrude. [R][E](abstract/read) — [BMC Medical Education 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10369684/); [Osteopathy G-study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5318234/); [Kannam et al.](https://arxiv.org/html/2410.01010v2)

Also warned against, on the method side: treating scale-separation reliability as inter-rater agreement ([Kinnear et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12246014/), read); treating a high alert-override rate as proof of fatigue ([Ray, Wilson et al. 2026](https://www.metrohealth.org/globalassets/metrohealth-documents/population-health-research-institute/ray-wilson-et-al-2026-alert-fatigue-systematic-review.pdf), abstract); projecting what was found in risk-selected items onto the unflagged population ([FRC Thematic Review](https://www.frc.org.uk/documents/6618/Thematic_Review_Audit_Sampling.pdf), abstract — the projection wording itself is recalled, not confirmed).

### Inferences
- Applied to a decision log, the warnings rule out: a composite "process score"; any threshold on hold time, session length or ask counts that changes a grade; a conformance or "typical path" indicator; reading a high taken-as-written share as not understanding (that is claim 6, settled only by asking); and showing a system-written verdict above the student's own words.
- They leave standing: rule-defined observables with their evidence one click away; flags worded as reasons to look, in two tiers; a random sample beside the flagged set; a coarse, structured oral on the student's own decisions; a judgement the instructor signs with a reason.

### Gaps
- Warnings 2, 3, 6 and 7 come from keystroke- and click-level logs; whether they hold with the same force for a log of deliberate decisions has not been studied. They are carried over here as the cautious default.
