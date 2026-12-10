# Narrative summaries of student data for teachers: data storytelling, rule/template-based text, LLM summaries — reliability, teacher trust, automation bias beside a grading decision

Research date: 9 December 2026. Conventions used below:

- Every LLM figure names the model generation it was measured on. Reliability figures age quickly; a 2023 number is not a 2026 number.
- "(search excerpt only)" means the claim was read in a search-result excerpt or abstract and the full text was not retrieved. Treat those as leads to verify.
- "Preprint" means not peer-reviewed at the time of reading. Several 2026 arXiv items are single-author preprints.
- Tables in two PDFs (TofuEval, Belem et al.) were machine-extracted from the PDF text layer; where a number depends on reading a garbled table row, that is said.

---

## 1. Data storytelling in learning analytics: what controlled studies found, and the design rules

### Takeaway
The strongest controlled result (Shao et al., CHI 2024, N = 103, not teachers) is that data stories raise **accuracy** of both lookup and comprehension (r ≈ 0.29–0.33) but do **not** make people faster overall. The teacher-specific evidence is small (6, 8 and 23 teachers), mostly qualitative, and comes with two recurring warnings: a prescriptive title that teachers disagree with is worse than no title, and more guidance is not monotonically better.

### Cited Findings

**The design rules (Echeverria, Martinez-Maldonado, Buckingham Shum et al.)**

- The core distinction is *exploratory* visualisation (for people with data expertise hunting for insights) versus *explanatory* visualisation (communicating a specific insight to someone who is expert in the domain but not in data); learning dashboards are criticised for being the former when teachers need the latter — [Martinez-Maldonado et al., CHI 2020](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/From%20Data%20to%20Insights.pdf)
- The six data-storytelling elements tested in the LAK'18 paper: (A) a descriptive/prescriptive **title** that states the message, (B) a **thicker line** for the critical series, (C) only the **key data points** shown, (D) **decluttering** (remove grids, legends, backgrounds — "maximising data-ink ratio"), (E) **text labels** adding context to salient points, (F) **shading** of key regions — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- What gets highlighted is decided by **if-then rules derived from the teacher's learning design**, not by the data alone: e.g. "if the teacher's intention is to know the overall [performance]… [put the] message as a big title in the graph"; the paper's example is that a system could highlight many changes in a graph, but should mark only the one event the teacher's intention makes salient — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- The CHI 2020 "layered" extension: split a complex record into **layers**, each one a single data story answering one pedagogical question; keep a faded static layer (a timeline of actions) as the shared frame; let the reader combine layers; make highlights in different layers visually distinct; define each layer's content from the learning design. Rules/templates encode the teacher's knowledge and generate the highlights, annotations and titles. One extra layer **exposes the if-then rules themselves** — [Martinez-Maldonado et al., CHI 2020](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/From%20Data%20to%20Insights.pdf)

**Teacher studies (small, mostly qualitative)**

- LAK'18 pilot: **six** associate teachers (ages 26–39, mean 2.33 years teaching), think-aloud, Tobii X-60 eye tracker, each teacher saw original and storytelling versions of the same charts. The authors state it was **not** designed to test two conditions experimentally — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- Results of that pilot: five of six teachers converged on the storytelling versions being easier to interpret; the **prescriptive title was ranked the most critical element** (five said it told them the main message before they read the detail); text labels and shading ranked next; highlighted data points and the thicker line ranked lower — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- Eye tracking (first 60 seconds): on the original charts fixation hotspots were spread along the whole line and the legend; on the storytelling versions attention concentrated on the text label and the key data points, not the axes or grid. Reported as representative heatmaps, not as a statistic — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- Two documented failure modes from the same pilot: (1) two teachers **disagreed with the title** ("balanced participation") because the chart showed one student dominating — the authors call out "the risks of over-prescriptive messages" for any automation of the storytelling elements; (2) one teacher said text labels "add noise and graph complexity" and can be "redundant with no extra information" — [Echeverria et al., LAK'18](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/Driving%20data%20storytelling%20from%20learning%20design.pdf)
- The journal version (Echeverria et al., *Journal of Learning Analytics*, 2018, "Exploratory versus Explanatory Visual Learning Analytics") reports the same educator pilot using the stories teachers told, eye tracking and preferences — [UTS repository record](https://opus.lib.uts.edu.au/handle/10453/160871)
- CHI 2020 studies: **eight** nursing-simulation educators (7–20 years' experience) in 45-minute individual interviews and 39 of 44 students in focus groups. All educators agreed the storytelling layers added significant value over the bare timeline. Qualitative only; no accuracy or time measures — [Martinez-Maldonado et al., CHI 2020](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/From%20Data%20to%20Insights.pdf)
- Concerns raised in the CHI 2020 studies: an educator said **false negatives would mislead** ("if the layer did not highlight all the mistakes…"); educators said the layers "keep people more accountable" and worried about misuse by outsiders; all educators agreed the rules should be **defined by the teacher** who designed the activity, and wanted to see the if-then rules — [Martinez-Maldonado et al., CHI 2020](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/From%20Data%20to%20Insights.pdf)
- Liu, Pozdniakov & Martinez-Maldonado (AJET, 2024): quasi-experiment with **23 teachers**, pupil dilation as a proxy for cognitive load; data-storytelling dashboards can reduce cognitive load, particularly for teachers with **low visualisation literacy**; the authors recommend them for that group (search excerpt only; the article page blocked automated access) — [AJET article page](https://ajet.org.au/index.php/AJET/article/view/8988)
- Pozdniakov et al. (*Journal of Learning Analytics*, doi 10.18608/jla.2024.8471), teachers thinking aloud over dashboards with and without guidance (colour emphasis, annotations): low-literacy teachers gave shallower interpretations; guidance did **not** deepen interpretation; some guidance helped teachers complete tasks correctly; "excessive visualization guidance can also be detrimental" — [JLA article page](https://learning-analytics.info/index.php/JLA/article/view/8471)

**The one controlled comparison with effect sizes (not teachers)**

- Shao, Martinez-Maldonado, Echeverria, Yan & Gašević (CHI 2024): **N = 103** crowd participants, within-subjects, six pairs of conventional chart versus data story on climate data, four multiple-choice questions per chart — [Shao et al., CHI 2024 (arXiv)](https://arxiv.org/html/2402.12634v2)
- **Accuracy** (guessing-corrected correct rate) was higher with data stories: overall median 0.889 versus 0.667 (Z = 4.733, p < 0.0001, **r = 0.33**); information-retrieval questions median 1.0 versus 0.778 (r = 0.29); comprehension questions 0.778 versus 0.556 (r = 0.286) — [Shao et al., CHI 2024 (arXiv)](https://arxiv.org/html/2402.12634v2)
- **Speed** did not improve overall: median 34.6 s versus 32.6 s (p = 0.85, r = 0.014). Only single-insight comprehension was faster (25.2 s versus 29.4 s, p = 0.028, r = 0.187); lookup questions were slower with data stories, not significantly (31.9 s versus 26.3 s, p = 0.10) — [Shao et al., CHI 2024 (arXiv)](https://arxiv.org/html/2402.12634v2)
- Participants credited **text annotations** most often for comprehension (N = 52); colour emphasis was rated helpful by 68; the abstract reports the benefits were not associated with visualisation literacy — [Shao et al., CHI 2024 (arXiv)](https://arxiv.org/html/2402.12634v2)

**Generative AI entering this line of work**

- A 2025 conference paper generating data-storytelling narratives with generative AI for competence assessment had teachers rate them; in the scenario where a student had **not** acquired all competences, teachers judged the generated narratives inadequate; adding the course's curriculum design to the prompt improved relevance (search excerpt only) — [SciTePress 2025](https://www.scitepress.org/Papers/2025/135673/135673.pdf)

### Inferences
- "Faster interpretation" is not supported by the one controlled study; "more accurate interpretation, same time" is. A designer should claim accuracy and focus, not speed.
- The pieces doing the work are words on the chart — the title and the annotations — which means the data-storytelling result is partly a result about short, rule-generated text. It supports a deterministic sentence placed on top of a visual, not prose alone and not a chart alone.
- The rule "the teacher's intention decides what is highlighted" maps directly onto a rubric: a check that passes or fails is already an if-then rule over the record, so its result is a legitimate, non-arbitrary thing to highlight.
- The "balanced participation" episode is the central caution: a title that *interprets* ("balanced") was contested by teachers looking at the same data, where a title that *counts* would not have been. Evaluative adjectives are where rule-based stories fail.
- Two teacher studies (Pozdniakov; Echeverria T6) say annotation has a ceiling. One message per view is consistent with both.
- Educators asked to see and own the rules. A summary generated by fixed, readable rules meets that request; an LLM summary cannot.

### Gaps
- No controlled experiment with teachers that measures interpretation accuracy and time for data stories versus plain dashboards with a sample above ~25 was found. The teacher evidence is n = 6, 8, 23.
- Pozdniakov et al. (LAK'23, doi 10.1145/3576050.3576063) and the Fernandez-Nieto data-storytelling editor work were not retrieved; their results are not reported here.
- The AJET cognitive-load statistics were not retrievable (site blocked automated access).
- No study found of data storytelling over *decision/process* records (branches, accept/reject events) as opposed to participation or performance time series.

---

## 2. Template / rule-based natural language generation from structured data: decisions from text versus charts or tables

### Takeaway
In the classic task-based evaluations, **human-written text beat graphs for decisions; rule-based generated text roughly matched graphs** (neonatal intensive care), and in one large study generated text beat graphics and text-plus-graphic beat both (N = 442, +24% and +44%). Rule/template systems make fewer semantic errors than neural or LLM generators; their weakness is narrative quality, not accuracy. Education-specific evaluations are few and preference-based.

### Cited Findings

- Portet, Reiter, Gatt, Hunter, Sripada, Freer & Sykes (*Artificial Intelligence* 173, 2009): BT-45 generated text summaries of ~45 minutes of neonatal ICU data. In an off-ward experiment, **human expert text led to better decisions than graphical displays, while BT-45's generated text led to decisions of similar quality to the graphs**. Textual analysis found the generated texts inferior to the experts' in narrative structure and temporal information — [Portet et al. 2009, abstract](https://www.um.edu.mt/library/oar/handle/123456789/22142)
- van der Meulen et al. (*Applied Cognitive Psychology* 24, 2010), same programme: an overall advantage for human-written text; generated text produced decisions "at least as good as" graphs. Law et al. (2005) had earlier found expert-written summaries could replace or supplement the graphs — [Gkatzia, content-selection survey](https://arxiv.org/pdf/1610.08375)
- Gatt et al. (*AI Communications*, 2009) review of the same systems: clinicians performed better with human-written text than graphs, worse with computer text than human text, and rated computer texts as useful as graphs; conclusion: the technology is "viable and comparable in its effectiveness for decision support to existing presentation modalities" (search excerpt only) — [Gatt et al. 2009](https://content.iospress.com/articles/ai-communications/aic453)
- Gkatzia, Lemon & Rieser (*IEEE Computational Intelligence Magazine*, 2017): task-based study, **442 adults**, weather decisions under uncertainty. Generated text gave **24% better decisions than graphical presentation; text combined with graphics gave 44% better**. Women did significantly better with the text — [Heriot-Watt record](https://researchportal.hw.ac.uk/en/publications/data-to-text-generation-improves-decision-making-under-uncertaint/)
- Huidrom, Belz & Lorandi (INLG 2024): 15 data-to-text systems on WebNLG 3.0 — 3 rule-based, 10 non-LLM neural, 2 LLMs — with word-span error annotation. **Symbolic (rule and template) systems made the fewest semantic errors**; non-LLM neural systems were more fluent with better coverage but more semantic errors; the LLM systems' particular weakness was superfluous content — [Huidrom et al., INLG 2024](https://aclanthology.org/2024.inlg-main.47/)
- Kasner & Dušek (2024), zero-shot data-to-text from fresh JSON/CSV/Markdown records (weather, product specs, hockey games, health time series, Wikidata; 100 examples per task). Share of outputs with at least one semantic error by human annotation: **Llama-2 7B 85%, Mistral-7B 80%, Zephyr-7B 74%, GPT-3.5-turbo-1106 60%**; mean errors per output 3.05 / 3.76 / 2.56 / 1.38. Authors' conclusion: too many semantic errors "to be usable in practice" zero-shot. *Model generation: 2023 small open models and GPT-3.5* — [Kasner & Dušek 2024](https://arxiv.org/html/2401.10186v1)
- Warczyński, Lango & Dušek (2025 preprint): have an LLM **write the rules once** (Python), then run the rule system with no LLM at generation time; the resulting rule-based system produced fewer hallucinations than the neural systems it was compared with, with the fewest disfluencies (search excerpt only) — [Warczyński et al. 2025](https://arxiv.org/html/2502.20609v1)

**Education-specific**

- Gkatzia et al. (2013): generating student feedback from time-series data with reinforcement-learned content selection; students rated the generated feedback **as good as the lecturers' feedback**; the paper notes the system must weigh both students' and lecturers' preferences, which differ — [Edinburgh record](https://www.research.ed.ac.uk/en/publications/generating-student-feedback-from-time-series-data-using-reinforce/)
- A 2025 preprint generating personalised feedback reports from tagged learning data with GPT-4 was evaluated by primary mathematics teachers; reports were rated well overall, with **clarity** the lowest-scoring dimension (mean 6.59; scale not confirmed) (search excerpt only) — [arXiv 2501.06819](https://arxiv.org/pdf/2501.06819)

### Inferences
- The gap between human-written and rule-generated text in the neonatal studies was *narrative* (ordering, linking events in time, saying what matters), not accuracy. For a record of 100–400 discrete decisions, the narrative demands are lighter than for continuous physiological signals: counts and a few named events carry most of it.
- "Text plus graphic beats either" (Gkatzia 2017) and "annotated chart beats plain chart" (Shao 2024) are the same finding from two literatures. The defensible modality is a deterministic sentence *with* a small visual, not a choice between them.
- Rule-based text is the only prose modality with a documented accuracy advantage. Its documented costs are stiffness and the engineering of the rules.
- "LLM writes the rules, a human reviews them, the LLM is absent at run time" is a way to get broader template coverage without any model in the path at reading time. It has thin evidence (one preprint) but is structurally compatible with a no-AI-in-grading rule, because the artefact reviewed is code.

### Gaps
- Exact decision scores for the neonatal experiments (numbers of clinicians, proportions correct per condition) were not retrieved; the primary PDFs failed to load.
- No education study was found that measures a *teacher's decision* (a grade, an intervention) made from generated text versus a chart or table. The education NLG evidence is preference and perceived quality only.
- Automated narrative progress reports to teachers or parents (commercial report-writing systems) have no retrieved independent evaluation.

---

## 3. LLM summaries of student activity, chat logs and event logs for instructors (2023–2026): faithfulness, teacher trust, grounding

### Takeaway
No study was found that measures the error rate of LLM summaries of student records *as read by teachers*, or how many errors teachers miss; the education evidence is small pilots in which teachers ask for fact-checking and traceability. General benchmarks put sentence-level error in LLM dialogue/meeting summaries at 14–28% on average across five 2023 models (about 4–14% for the best of them) and ~1.5% hallucinated / ~3.5% omitted sentences for a tuned GPT-4 pipeline, and — the number that matters most for a structured log — **current 2025–26 models asked to turn structured data into text in one call still show 11–54% numeric error, against 0.7% when code computes and the model only phrases**. Source links help readers catch errors (70% versus 12.5% correct on hallucinated summaries) but citations also raise trust when they are wrong.

### Cited Findings

**Faithfulness of LLM summarisation — measured rates (say which model)**

- TofuEval (Tang et al., NAACL 2024): topic-focused summaries of interviews (MediaSum) and city-council meetings (MeetingBank), 1,479 summaries from five LLMs, sentence-level labels by professional annotators. **Average sentence-level error rate: 17.5% (MediaSum) and 14.4% (MeetingBank) on main topics; 27.8% on both for marginal topics. Summary-level (any error in the summary): 37.2% / 30.4% main, 46.0% / 43.6% marginal.** *Models: Vicuna-7B, WizardLM-7B/13B/30B, GPT-3.5-Turbo (2023 generation)* — [TofuEval](https://arxiv.org/pdf/2402.13249)
- Same paper, best model (GPT-3.5-Turbo; row identified by position in a machine-extracted table, so verify before quoting): sentence-level 8.8% / 4.4% on main topics and 13.6% / 9.4% on marginal topics; summary-level 22.2% / 10.9% and 27.2% / 19.8% — [TofuEval](https://arxiv.org/pdf/2402.13249)
- Same paper: errors rise when the model is asked about a topic the document barely covers — models fill in with outside knowledge ("extrinsic information"); larger models were not reliably more faithful than smaller ones — [TofuEval](https://arxiv.org/pdf/2402.13249)
- Same paper, on using an LLM to check the summary: "all LLMs we studied (including GPT-4), when used as binary factual consistency evaluators, perform poorly at detecting errors in LLM-generated summaries"; specialised non-LLM factuality metrics did better than most LLM checkers — [TofuEval](https://arxiv.org/pdf/2402.13249)
- Belem et al. (Findings of NAACL 2025), multi-document summarisation of up to 10 news articles or conversations: on average **up to 45% (news) and 75% (conversations) of summary content counted as hallucinated**, more often **towards the end of the summary**. Asked to summarise a topic that is not in the input, GPT-3.5-Turbo still produced a summary 79.35% of the time and GPT-4o 44%. *Models: gpt-3.5-turbo-0125, gpt-4o-2024-05-13, gemini-1.5-flash, Llama 3.1 70B, Qwen 2 72B (2024 generation)* — [Belem et al. 2025](https://aclanthology.org/2025.findings-naacl.293.pdf)
- Important qualifier on that 75%: it is measured against reference "insights", and manual review of 700+ items found most errors were off-topic or overly generic content, with **misrepresented details at 9–37% and outright fabrication at 0–9%** (news domain). Rule-based and LLM post-filters cut hallucinated content by at most 7 points while removing up to 6% of relevant content — [Belem et al. 2025](https://aclanthology.org/2025.findings-naacl.293.pdf)
- Asgari et al. (*npj Digital Medicine*, 2025), clinical notes from consultation transcripts, 12,999 note sentences and 49,590 transcript sentences reviewed by 50 doctors: **hallucination rate 1.47% of sentences (44% of them major); omission rate 3.45% (16.7% major)**. *Model: GPT-4-32k-0613, temperature 0, after prompt iteration* — [Asgari et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12075489/)
- Same paper: rates moved a lot with prompt and workflow. One restructuring cut major hallucinations from 4 to 1 and major omissions from 24 to 10 across 25 notes; another change ("atomisation") **raised major hallucinations from 4 to 25** and was abandoned — [Asgari et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12075489/)
- Structured data, current models — Cheng, Han & Sun (May 2026 preprint), text from structured health records over 280 user-nights. One-call "structured zero-shot" **numeric error: GPT-5 nano 54.2%, GPT-4o mini 20.7%, GPT-OSS-20B 15.5%, GPT-OSS-120B 21.5%, Claude Haiku 4.5 11.0%, Claude Sonnet 4.6 24.2%**. Few-shot one-call was no reliable fix (3.4% to 38.9% across the same models) — [Cheng et al. 2026](https://arxiv.org/html/2605.29652)
- Structured data, earlier models: 60–85% of zero-shot data-to-text outputs contained at least one semantic error (GPT-3.5 and 7B open models, 2023) — [Kasner & Dušek 2024](https://arxiv.org/html/2401.10186v1)
- LLM "judges" of summary consistency disagree with themselves across identical runs: Krippendorff's α over three runs on a factual-consistency benchmark was 0.33 (Llama-3.1-70B), 0.63 (DeepSeek-R1 distilled) and 0.79 (Qwen3-32B) — [Haldar & Hockenmaier 2025](https://arxiv.org/html/2510.27106)

**Education: LLM summaries shown to teachers**

- A search across 2023–2026 found **no study reporting measured accuracy of LLM summaries of student chat or activity logs for instructors, nor the share of errors instructors failed to notice**. A 2026 article on a lecture-specific AI tutor ships a lecturer dashboard with AI-generated weekly summaries and states that their accuracy, usefulness and pedagogical reliability were **not systematically evaluated** (search excerpt only) — [Educ. Sci. 2026](https://doi.org/10.3390/educsci16050812)
- Davalos et al. (IUI 2026; arXiv Sept 2025), gaze-analytics dashboard with LLM-written classroom reports and a conversational agent: five teachers evaluated reports, two tested the agent. Teachers found the agent helpful for explaining visualisations, found reports sometimes too verbose, and **raised concerns about "the factual reliability of the responses", especially where an insight could not be checked against raw data; they asked for a mechanism to validate outputs, fact-checking features, traceability and source citations**. The paper does not report an error count. *Model not named* — [Davalos et al. 2025](https://arxiv.org/html/2509.03741)
- Liu et al. (Dec 2025 preprint), seven-week pilot, 21 secondary teachers, 600+ students, a platform feature summarising student–AI conversations: per a search excerpt, teachers reviewed 140+ summaries, **half were rated "Yes" on all five quality dimensions**, and four were rated "No" on more than one (search excerpt only; the abstract page does not carry these figures and the full text was not retrieved) — [Liu et al. 2025](https://arxiv.org/abs/2512.12045)
- "Listening with Language Models" (2025 preprint): pilot in two graduate classrooms; the instructor reported that reading the bot's conversation summaries gave deeper insight into students. Qualitative, one instructor (search excerpt only) — [arXiv 2508.11707](https://arxiv.org/pdf/2508.11707)
- An LLM-written teacher report from multimodal reading data: authors conclude LLMs "effectively synthesize" the analytics into teacher-friendly reports and flag hallucination, bias and explainability as risks needing a human in the loop (search excerpt only) — [arXiv 2503.02099](https://arxiv.org/pdf/2503.02099)
- Demand exists: teachers in an EFL-writing dashboard study asked for LLM summaries of students' chat-log behaviour, and educators in the CodeAid deployment asked for dashboards over student queries — [EFL dashboard, arXiv 2410.15025](https://arxiv.org/pdf/2410.15025); [CodeAid, CHI 2024](https://dl.acm.org/doi/fullHtml/10.1145/3613904.3642773)
- Editrail (Zhang et al., Jan 2026 preprint), the closest controlled instructor study — and it tests a **deterministic visualisation**, not an LLM summary. 12 programming instructors, within-subject, 40 coding histories from 20 students. Baseline = final code plus the raw AI chat history. **Accuracy on questions about how the student used AI: 0.79 (SD 0.13) with the process timeline versus 0.31 (SD 0.14) with raw logs, p < 0.00001; time not significantly different (816 s versus 842 s)** — [Editrail](https://arxiv.org/html/2601.20085v1)
- Same study: raw chat logs "may create a false sense of confidence" — with the baseline instructors reported they understood the student's AI use (4.50 of 7) while scoring 0.31. Even with the same visualisation, instructors **disagreed about what counts as productive AI use**. An experimental LLM feature (GPT-3.5-turbo) that generated questions to ask the student drew doubts about question quality — [Editrail](https://arxiv.org/html/2601.20085v1)

**Does grounding / citation back to sources reduce errors or over-trust?**

- Traceable Text (Kambhamettu, Flores & Head, UIST 2024): summaries whose phrases link to source passages; 20 participants analysed, within-subjects, medical notes. On summaries containing real GPT-4 hallucinations, **answers were correct 70% of the time with phrase-level links versus 12.5% without (χ² = 27.3, p ≈ 2×10⁻⁷), and faster (1.8 versus 2.9 minutes)**. On expert-validated summaries, 90% versus 75% (p = .08, not significant) — [Traceable Text](https://arxiv.org/html/2409.13099v1)
- Same paper: the links themselves were imperfect — of 159 checked, 129 fully correct, 18 with semantic issues, 12 wrong — and the authors list over-trust of incorrect links and shallower reading of the source as risks — [Traceable Text](https://arxiv.org/html/2409.13099v1)
- Kim, Vaughan, Liao, Lombrozo & Russakovsky (CHI 2025), pre-registered, **N = 308**, answers generated with ChatGPT-4o: adding clickable **sources** to an incorrect answer cut agreement with it from 78.2% to 68.2%; adding an **explanation** raised agreement with an incorrect answer from 78.2% to 82.8%. Participants who actually clicked a source were more accurate (60.1% versus 49.2%) and took about twice as long (2.11 versus 1.08 minutes). An explanation that contradicted itself reduced over-reliance (69.7% versus 83.3% agreement) — [Kim et al., CHI 2025](https://arxiv.org/html/2502.08554v1)
- Ding et al. (AAAI 2025): trust in a chatbot's answer **rose when citations were present even when the citations were random**, and fell when participants checked them — [Ding et al. 2025](https://arxiv.org/abs/2501.01303v1)

**What shipping products do (vendor documentation — claims, not evidence)**

- Khanmigo (vendor): "Summarize Student Chat History — Gain insights from compiled summaries of student Khanmigo chats", available only to teachers rostered in a Khan Academy Districts partner district; plus a "Class snapshot" of performance and trends — [Khan Academy blog](https://blog.khanacademy.org/khanmigo-features/)
- Turnitin Clarity (vendor documentation, per search excerpts): the instructor's Writing Report has a writing-process overview with "summarized insights"; the AI-chat section is a bulleted summary of AI usage and chat themes, each theme linking to the specific chat exchange and the full history; flags appear in the submission list; students see the report only if the instructor allows it; the guide says the report "does not replace your professional judgment" — [Turnitin guide](https://guides.turnitin.com/hc/en-us/articles/37195716344205-Introduction-to-the-Clarity-Assignment); [UCLA summary](https://dts.ucla.edu/initiatives/bruin-learn-center-excellence/academic-tech-tools/turnitin-clarity)
- Flint (vendor comparison page): lists "class-wide summaries" among its features — [Flint](https://flintk12.com/flint-vs-magicschool)

### Inferences
- The error modes line up badly with a grading reader. Errors cluster where the source says little about the asked-for topic (TofuEval's marginal topics), at the end of the summary (Belem), and in numbers and comparisons (Cheng). A teacher asking "did this student think for themselves?" of a thin record is the marginal-topic case.
- Omission is roughly twice hallucination in the one study that measured both (3.45% versus 1.47%). In a record of decisions, an omitted cut-with-reason or an omitted ask-for-help changes the picture as much as an invented one, and a reader cannot see an omission.
- Rates are properties of a prompt-and-pipeline, not of a model: one prompt change multiplied major hallucinations sixfold. Any LLM summary would need its own measured rate on this record type and re-measurement at every model or prompt change.
- A record of 100–400 typed events is structured data, not a long conversation. The relevant evidence is the data-to-text line (11–54% numeric error one-call; 0.7% when code computes), not the meeting-summary line. The summary's facts — counts, which branch was cut, who wrote what — are computable exactly, so an LLM has nothing to add to them but risk.
- A second LLM cannot be the safety net: LLM fact-checkers performed poorly at finding LLM summary errors and are self-inconsistent across runs.
- Links to source events are the only measure with a strong positive result, and its mechanism is that the reader looks. Citations that are present but unread raise trust without raising accuracy. A linked summary must make the check nearly free (one hover, the event in place), or it buys confidence rather than correctness.
- Editrail is evidence *for* a deterministic process view over raw logs, and evidence that the raw log produces confident misreading. It is not evidence about LLM summaries, and should not be cited as such.
- Teachers in the pilots asked for exactly what a deterministic, event-linked summary gives by construction: checkability against the raw record.

### Gaps
- **No measured hallucination or omission rate for LLM summaries of student activity logs, tutoring chats or programming-assistant logs shown to instructors was found.** Nor any measure of errors teachers failed to catch in such summaries. This is the largest hole in the evidence for this question.
- No faithfulness benchmark was found for summarising *event logs of typed decisions* of a few hundred items; the nearest are dialogue/meeting summarisation and structured health data.
- Figures for the newest frontier models on long-dialogue summarisation with human sentence-level annotation were not found; the human-annotated dialogue benchmarks retrieved test 2023–2024 models.
- Whether sentence-level source links reduce over-trust for *teachers reading student records* is untested; the two link studies used patients reading medical notes and crowd workers answering questions.
- The Liu et al. teacher ratings of conversation summaries need verification from the full text.
- SchoolAI, MagicSchool and Canvas/Instructure teacher-summary features were not documented from primary vendor pages in this pass.

---

## 4. Automation bias and anchoring in assessment: does an AI score, label, flag or summary shift the grader?

### Takeaway
Yes, and the direction is consistent across four 2026 studies of teachers: graders move toward what the machine showed, correct only about half of a planted error, are *more* deferential to a harsh mark when it is labelled AI (+22% residual error, N = 1,339), and mark an identical paper 13–20 points lower out of 100 when an AI-detector report says 87% rather than 7% (ηp² = 0.75, N = 214). Explanations and rationales increase movement toward the AI rather than scrutiny of it, and graders under-report the influence.

### Cited Findings

**Experiments with teachers and an AI output beside the grade**

- Goulas, Megalokonomou & Sotirakopoulos (*PNAS Nexus*, June 2026), pre-registered, **N = 1,339** in-service teachers in Greece. Teachers regraded an exercise carrying a pre-assigned 5/10 labelled as from a human colleague or an AI grader; the fair grade was 8/10 (harsh condition) or 2/10 (lenient). Outcome: absolute gap between the teacher's grade and the fair grade — [Goulas et al. 2026](https://academic.oup.com/pnasnexus/article/5/6/pgag146/8703788)
- **Harsh mark: mean residual gap 1.39 points under the human label and 1.59 under the AI label; the AI label raised the gap by 0.300 points with controls (P = 0.003), about 22% more error left standing.** Lenient mark: 1.93 (human) versus 1.81 (AI), difference −0.108, P = 0.685, not significant — [Goulas et al. 2026](https://academic.oup.com/pnasnexus/article/5/6/pgag146/8703788)
- Mechanism: perceived ability of the grader explained ~73% of the AI effect and perceived responsibility ~47%. The AI–human gap was larger among teachers under 51, those with a master's or doctorate, humanities teachers and those with **high technological literacy** (β = 0.486). Limitation noted by the authors: a checklist-style task where the right grade is easier to infer than in real marking — [Goulas et al. 2026](https://academic.oup.com/pnasnexus/article/5/6/pgag146/8703788)
- Du, Liu & Xian (*Frontiers in Psychology*, July 2026), 2×2 between-subjects, **214 university teachers**, the same course paper with a fictitious detector report showing AI content of 7% or 87%, with or without red highlighting. **Mean score out of 100: 73.3 and 71.9 at 7%; 60.6 and 51.6 at 87% — F(1,210) = 615.1, ηp² = 0.745.** Ratings of originality, language and logical structure all fell (ηp² 0.53–0.70). Red highlighting on top of the 87% label cost a further ~9 points (d = −1.94) — [Du et al. 2026](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1889402/full)
- Caveats stated by those authors: no a-priori power analysis, a deliberately extreme contrast, vignette judgements and stated intentions rather than real grading — [Du et al. 2026](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1889402/full)
- Gojo Cruz & Matias (AIED 2026 workshop), 10 computer-science faculty grading ten Python submissions with and without pre-generated evaluations (*model: OpenAI o4-mini-high*). Faculty **overrode 35 of the AI's 60 zero scores (58.3%) and let 25 stand (41.7%)**; faculty totals averaged 8.52 against the AI's 7.60 (d = 0.708, p = .052). No time saving (11.80 versus 11.32 minutes; power ≈ 9%); perceived workload fell (r = .696) — [Gojo Cruz & Matias 2026](https://ceur-ws.org/Vol-4248/paper5.pdf)
- Same study, behaviour: three grader types — **2 "AI-first"** (self-reported trust ≥ 90%, minimal checking), 4 "AI-as-reference", 4 "human-first". Some participants revised scores after reading the AI output without re-examining the code. One said: "Instead of me having the authority, it feels like ChatGPT has authority… I changed my behavior because of its suggestions" — [Gojo Cruz & Matias 2026](https://ceur-ws.org/Vol-4248/paper5.pdf)
- Creta & De Mauro (IFKAD 2026), exploratory pilot, **n = 3** evaluators, 12 short answers, AI grades with and without a rubric breakdown and written justification (*model: Claude Opus 4 in a retrieval pipeline*). Mean distance from the AI score: 1.92 points (score only) versus 1.17 (score + explanation). When evaluators graded first and then saw the AI: **revised in 2 of 6 cases with the score alone, 4 of 6 with the explanation; all six revisions moved toward the AI**; mean move 0.5 versus 1.5 points — [Creta & De Mauro 2026](https://www.ademauro.com/wp-content/uploads/2026/07/CRETA-ASAG.pdf)
- Same pilot: evaluators rated the AI's influence on them at 3.3 of 7 while half of their independent-first grades were revised toward it — a gap between felt and actual influence. Three participants; treat as illustration only — [Creta & De Mauro 2026](https://www.ademauro.com/wp-content/uploads/2026/07/CRETA-ASAG.pdf)

**The regulator's reading**

- Ofqual working paper (January 2026): where humans check every AI-generated mark there is an "anchoring effect and/or risk of uncritical human review"; a **parallel model** (AI and human mark separately, discrepancies flagged) avoids anchoring; human performance at *checking* may not match performance at marking. AI as sole marker "does not comply with Ofqual's regulations", and "Current evidence does not support an overall or general case for the validity of AI marking in high stakes qualifications" — [Ofqual 2026](https://www.gov.uk/government/publications/principles-of-ai-use-in-marking/principles-of-ai-use-in-marking)

**Anchoring and bias in marking without AI (base rates)**

- Malouff & Thorsteinsson (*Australian Journal of Education*, 2016), meta-analysis of experiments giving graders irrelevant information about the student (ethnicity, attractiveness, **poor prior performance**, etc.): 20 studies, 1,935 graders, **g = 0.36**; no bias type differed significantly from the others; no difference between school and university graders — [Malouff & Thorsteinsson 2016](https://journals.sagepub.com/doi/abs/10.1177/0004944116664618)
- Malouff et al. (2013): faculty and teaching assistants randomly shown the same student giving a good or a poor oral presentation then graded that student's written work differently — prior exposure biased the later grade; the authors recommend anonymous marking — [Malouff et al. 2013](https://journals.sagepub.com/doi/abs/10.1177/0098628313487425)

**Automation bias outside education (effect sizes)**

- Goddard, Roudsari & Wyatt (*JAMIA*, 2012), systematic review: erroneous decision-support advice raised the risk of an incorrect decision by **26%** relative to no support; mediators include task inexperience, cognitive load and trust in the system — [Goddard et al. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3240751)
- Dratsch et al. (*Radiology*, 2023): 27 radiologists, 50 mammograms. When the purported AI suggested a wrong category, correct readings fell from **79.7% to 19.8% (inexperienced), to 24.8% (moderately experienced), and from 82.3% to 45.5% (very experienced)** — [RSNA summary](https://www.rsna.org/news/2023/may/ai-bias-may-impair-accuracy); [figures](https://www.breastcancer.org/research-news/ai-advice-mammograms)

**Explanations and questions**

- Explanations raise reliance on wrong answers (78.2% → 82.8% agreement with an incorrect answer), while a visible inconsistency lowers it — [Kim et al., CHI 2025](https://arxiv.org/html/2502.08554v1)
- Danry, Pataranutaporn, Mao & Maes (CHI 2023), **N = 204**: reframing the AI's reasoning as a **question** to the person improved their discernment of logically flawed statements compared with no feedback and compared with causal explanations, even explanations from an always-correct system — [Danry et al., CHI 2023](https://www.media.mit.edu/publications/don-t-just-tell-me-ask-me-ai-systems-that-intelligently-frame-explanations-as-questions-improve-human-logical-discernment-accuracy/)

### Inferences
- Approximate reading of Goulas et al.: the planted mark was 3 points from fair and the mean residual gap was 1.4–1.9, so on average teachers left roughly half of a known-wrong mark in place (about 46% harsh/human, 53% harsh/AI, 60–64% lenient). The gap is an absolute difference so this is rough, but the order of magnitude — half the anchor survives review — matters more than the AI-versus-human difference.
- The asymmetry is the danger for a process summary: a *negative* machine statement about a student is the kind that survives. "Took most of this from the AI" written by a model would behave like the harsh mark and the 87% label, not like a neutral description.
- Expertise and AI literacy are not protection: the larger effect among technologically literate and more highly educated teachers, and the 45.5% figure for very experienced radiologists, both point the same way.
- A summary is an explanation without a number, and explanations are what moved graders most (Creta; Kim). Removing the score while keeping evaluative prose does not remove the anchor.
- Presentation is part of the effect: red highlighting alone was worth nine points. Colour, ordering and adjectives in a process view are assessment decisions, not styling.
- The detector study shows a label about *authorship* contaminating judgements of *quality* (language, logic, originality) on an identical paper. A provenance display beside a rubric has the same shape. The mitigation the evidence supports is to keep provenance facts neutral and exact, and to keep the rubric score mechanically independent of them.
- "Human in the loop" is a weak control on its own. The workable controls in the evidence are structural: human judges first and independently (Ofqual's parallel model), the machine shows facts or asks questions rather than verdicts (Danry), and the reader can see the source.
- Even judging first does not immunise: in the three-person pilot half of independent-first grades were then revised toward the AI. The safest position is that no machine judgement is shown at all.

### Gaps
- No experiment was found that shows a grader an **AI-written narrative summary of a student's process** (rather than a score, a detector percentage or a rubric justification) and measures the shift in grade. The inference from scores and labels to prose summaries is by analogy.
- No study was found testing whether *deterministic* counts shown beside a grade ("3 of 17 decisions taken from the AI as written") anchor graders, or by how much. Neutral facts can anchor too; this is untested.
- Algorithm aversion/appreciation among teachers specifically (experiments comparing identical advice labelled AI versus expert) was not retrieved beyond the Goulas result, which shows deference rather than aversion for harsh marks.
- Classic sequential-anchoring studies in essay marking (contrast and order effects between scripts) were not retrieved.
- Three of the four teacher studies are 2026 publications with small samples or vignette designs; only Goulas et al. is large and pre-registered.

---

## 5. Consistency of LLM judgement on student work: test–retest and inter-run agreement (2023–2026)

### Takeaway
Run-to-run stability ranges from near zero to excellent depending on model and task design: ICC −0.04 to 0.84 for holistic essay scoring across five 2024 models, ICC 0.94–0.99 for GPT-4 on short answers, ICC 0.96 for a 2026 agentic grader on rubric-decomposed exams, and ~95% unanimous across four runs when the rubric is binary. But stability is not validity — stable judges still correlate only .47–.56 with humans, differ from each other by 15–33% of the scale, and **shift by up to 133 points on a 1000-point scale when the vendor updates the model**.

### Cited Findings

- Seßler, Fürstenberg, Bühler & Kasneci (LAK 2025): 20 German essays from Year 7–8 pupils, ten criteria, repeated runs. **ICC across runs: GPT-3.5-turbo-0125 0.84; GPT-4o-2024-05-13 0.73; o1-preview 0.80; LLaMA 3-70B −0.04; Mixtral 8x7B 0.01.** Spearman correlation with teachers' overall score: 0.418, 0.575, 0.742, 0.091, 0.311. GPT-4o and o1 scored significantly higher than teachers (4.34 and 4.41 versus 3.65 on a six-point scale). Agreement was best on language criteria and weakest on content — [Seßler et al. 2025](https://arxiv.org/html/2411.16337v1)
- Hackl et al. (*Frontiers in Education*, 2023): *GPT-4 (2023)* rating macroeconomics answers repeatedly over time, **ICC 0.94–0.99** (search excerpt only) — [Hackl et al. 2023](https://www.frontiersin.org/articles/10.3389/feduc.2023.1272229)
- AlGhamdi (Nov 2026 preprint, single author): *Claude Opus 4.6 run as an agentic grader* on handwritten 20-mark exams with three rubric files. **Test–retest ICC = 0.96** (two sessions a week apart, 15 papers); r = 0.97 and mean absolute error 0.85 marks against the instructor (who is the author and the sole benchmark); a small AI-positive bias of 0.68 marks; judged "not yet ready to replace instructor judgement at boundary cases" — [AlGhamdi 2026](https://arxiv.org/abs/2611.13217)
- A second Nov 2026 preprint on multimodal grading of handwritten work decomposed into **binary rubric criteria**: about **94.7% of candidates received a unanimous classification across four independent runs**; residual variation attributed to genuinely ambiguous answers (search excerpt only) — [arXiv 2611.35608](https://arxiv.org/pdf/2611.35608)
- Sunkavalli (Aug 2026 preprint, single author, pre-registered audit): 12 LLM judges from 4 providers on 2,377 essays (ENEM/Essay-BR and ASAP). **Judge severity spans 219 points on ENEM's 0–1000 scale; on ASAP the spread between judges is 15–33% of the score range against ~1% between trained humans. All five model-version contrasts shifted severity, by up to 133 points.** Self-consistency was adequate (φ ≥ .80 with two replications); judge–human correlations sat in a .47–.56 band — [Sunkavalli 2026](https://arxiv.org/abs/2608.29517)
- Haldar & Hockenmaier (Oct 2025), LLMs as judges run three times with identical prompts: Krippendorff's α of 0.33 / 0.63 / 0.79 on a binary factual-consistency task and 0.27 / 0.51 / 0.56 on pairwise preference (*Llama-3.1-70B, DeepSeek-R1 distilled, Qwen3-32B*); the best judge gave the same verdict in all three runs in only **61.3%** of preference cases. Switching sampling off made agreement with humans slightly *worse*; majority vote over three runs helped. Few-shot and chain-of-thought prompting did not improve self-consistency — [Haldar & Hockenmaier 2025](https://arxiv.org/html/2510.27106)
- As a factual-consistency checker, *GPT-4 (2023)* agreed with itself across three runs at 0.90–0.96 while *Vicuna-13B/33B* ranged 0.00–0.38 — [TofuEval](https://arxiv.org/pdf/2402.13249)
- Classifying student *process* rather than product — an EMNLP 2026 paper on coding learner–chatbot interactions: zero-shot LLM agreement with human labels **κ ≤ 0.53 against human–human κ = 0.73**; the authors warn aggregate scores hide annotation errors (search excerpt only) — [EMNLP 2026](https://aclanthology.org/2026.emnlp-main.499.pdf)
- With iterative prompt refinement, one 2026 preprint coding tutoring dialogue reached κ = 0.91 against humans using *Claude Opus 4.5* — a human–LLM agreement figure, not a repeated-run one (search excerpt only) — [arXiv 2603.27440](https://arxiv.org/html/2603.27440v1)
- Human comparison from the same kind of task: ten faculty grading rubric items on Python submissions reached ICC = 0.977 — [Gojo Cruz & Matias 2026](https://ceur-ws.org/Vol-4248/paper5.pdf)
- Regulator's position: generative systems "may not give the same output for the same response", so reliability is an empirical question for each approach and needs ongoing monitoring — [Ofqual 2026](https://www.gov.uk/government/publications/principles-of-ai-use-in-marking/principles-of-ai-use-in-marking)

### Inferences
- The pattern across studies: the more the judgement is decomposed into narrow, binary, rubric-bound questions, the more stable the model — and the closer the task gets to something a deterministic rule could do outright. Holistic judgement, where an LLM would add something a rule cannot, is where consistency is worst.
- Within-version stability and across-version stability are different risks. A course runs for a term; a vendor model changes under it. A 133-point severity shift between versions means two cohorts — or two halves of one cohort — could be read by different judges without anyone changing a line of code. A deterministic rule has no version drift.
- High test–retest with modest human agreement (.47–.56) means the model is consistently applying a standard that is not the teacher's. Averaging runs fixes noise, not this.
- Process classification (what kind of move was this?) sits below human–human agreement zero-shot. If the event types are recorded at the moment they happen, as typed events, the classification problem does not arise.
- A process *summary* inherits all of this: asked twice, a model will stress different events. Two students with the same record could receive differently-weighted summaries, which is an equity problem independent of accuracy.

### Gaps
- The "~68% same grade on repeat" figure attributed to Carnegie Mellon in the product's own design notes could not be located in this pass; it should be re-sourced or dropped.
- No repeated-run consistency study was found for LLM **summaries** of student records (do two runs select the same events, reach the same characterisation?).
- No test–retest figure was found for LLM classification of student process logs specifically; the κ figures above are agreement with humans.
- Several 2026 items here are single-author preprints with small samples or the author as sole benchmark.

---

## 6. Regulatory and policy constraints on AI-written evaluative summaries of students

### Takeaway
In the EU, an AI system "intended to be used to evaluate learning outcomes" is high-risk under Annex III, with obligations now applying from **2 December 2027** after the 2026 Digital Omnibus; the "preparatory task" exemption is unavailable where the system profiles individuals, and the Act itself names automation bias as something the deployer must be equipped to resist. UK and US guidance converge on: do not put identifiable pupil data into generative tools without a lawful basis, never let student work train a model, keep a human responsible, and — from Ofqual — no AI as sole marker and beware anchoring when humans "check" AI marks.

### Cited Findings

**EU AI Act**

- Annex III, point 3 (education and vocational training) lists as high-risk AI systems intended to be used: (a) to determine access or admission or to assign persons to institutions; (b) **to evaluate learning outcomes, including when those outcomes are used to steer the learning process**; (c) to assess the appropriate level of education a person will receive or can access; (d) for monitoring and detecting prohibited behaviour of students during tests — [EU AI Act, Annex III](https://artificialintelligenceact.eu/annex/3/)
- Article 6(3): an Annex III system is not high-risk if it does not pose a significant risk and meets one of four conditions — it performs a narrow procedural task; improves the result of a previously completed human activity; detects decision-making patterns or deviations without replacing or influencing the human assessment; or **performs a preparatory task to an assessment** relevant to the Annex III use cases. But an Annex III system "shall always be considered to be high-risk where the AI system performs **profiling of natural persons**" — [EU AI Act, Article 6](https://artificialintelligenceact.eu/article/6/)
- Article 6(4): a provider relying on that exemption must document the assessment before placing the system on the market and is subject to registration — [EU AI Act, Article 6](https://artificialintelligenceact.eu/article/6/)
- Article 14(4): high-risk systems must be supplied so that the people overseeing them can understand capacities and limitations, **"remain aware of the possible tendency of automatically relying or over-relying on the output" ("automation bias")**, correctly interpret output, decide not to use it in a particular case, and intervene or stop it — [EU AI Act, Article 14](https://artificialintelligenceact.eu/article/14/)
- Timeline (as of December 2026, from law-firm summaries; the Official Journal text was not read directly): the Digital Omnibus on AI was published as **Regulation (EU) 2026/1744 on 24 July 2026 and entered into force on 27 July 2026**. Stand-alone Annex III high-risk obligations moved from 2 August 2026 to **2 December 2027**; product-embedded (Annex I) to 2 August 2028 — [White & Case](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act); [Lewis Silkin](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today-102nedo)
- Same amendment: Article 50 transparency obligations kept their 2 August 2026 date; the Article 4 AI-literacy duty was softened from ensuring a level of literacy to supporting its development; fixed dates replaced the Commission's proposed conditional trigger — [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)

**GDPR**

- Article 22(1): a data subject has "the right not to be subject to a decision based solely on automated processing, including profiling" that produces legal or similarly significant effects; where the exceptions apply (contract, law, explicit consent) the controller must provide safeguards including human intervention, the chance to express a view, and to contest the decision — [GDPR Article 22](https://gdpr-info.eu/art-22-gdpr/)

**UK**

- Department for Education, *Generative artificial intelligence (AI) in education* (updated 12 August 2025): "It is recommended that personal data is not used in generative AI tools"; "any data entered should not contain information that could allow an individual to be identified"; "Any content produced requires critical judgement to check for appropriateness and accuracy"; output "remains the responsibility of the professional who produced it and the organisation they belong to" — [DfE guidance](https://www.gov.uk/government/publications/generative-artificial-intelligence-in-education/generative-artificial-intelligence-ai-in-education)
- Same guidance: "Schools and colleges must not allow or cause students' original work to be used to train generative AI models" without permission from the student (or parent/guardian for a minor) or a copyright exception; essays and homework are given as examples of such work — [DfE guidance](https://www.gov.uk/government/publications/generative-artificial-intelligence-in-education/generative-artificial-intelligence-ai-in-education)
- Ofqual, *Principles of AI use in marking* (working paper, 14 January 2026, regulated qualifications in England): AI as the sole mechanism for a student's mark does not comply with its regulations; "human in the loop" needs clear definition to be meaningful; LLM-based systems are largely black boxes and explanation methods "can produce misleading explanations"; reliability must be shown per context and monitored — [Ofqual 2026](https://www.gov.uk/government/publications/principles-of-ai-use-in-marking/principles-of-ai-use-in-marking)

**UNESCO**

- *Guidance for generative AI in education and research* (7 September 2023; page updated January 2026): proposes a human-centred, age-appropriate approach to ethical validation and pedagogical design; recommends regulation "mandating the protection of data privacy" and "setting an age limit for the independent conversations with GenAI platforms"; observes that institutions are "largely unprepared to validate the tools" — [UNESCO](https://www.unesco.org/en/articles/guidance-generative-ai-education-and-research)

**United States**

- US Department of Education, Office of Educational Technology, *Artificial Intelligence and the Future of Teaching and Learning* (May 2023): "humans in the loop" is its first recommendation; teachers should be able to understand how a model works so they can decide to use, modify or **override** it, especially for decisions about individual students; in formative assessment humans should stay "in the loop and in control"; watch for algorithmic discrimination; it flags "the danger of surveillance" — [THE Journal summary](https://thejournal.com/Articles/2023/06/01/The-Role-of-AI-in-Assisting-Teachers-and-in-Formative-Assessments-of-Students.aspx)
- The report's shorthand for acceptable educational AI is "inspectable, explainable, overridable" (search excerpt of the report's core-messages handout; the ed.gov PDFs refused automated access) — [ED core messages](https://www2.ed.gov/documents/ai-report/ai-report-core-messages.pdf)
- A published critique argues that making a human the default for every application is over-broad (opinion) — [ITIF 2023](https://itif.org/publications/2023/07/19/the-department-of-education-shouldnt-treat-human-in-the-loop-as-a-silver-bullet-for-ai/)
- FERPA: a vendor can receive education records without consent as a "school official" only if it meets the criteria in the school's annual notice, has a legitimate educational interest, performs a function the school would otherwise use its own staff for, uses the data only for the authorised purpose, and remains under the school's direct control — [US ED Student Privacy FAQ](https://studentprivacy.ed.gov/faq/who-school-official-under-ferpa); [Future of Privacy Forum](https://fpf.org/blog/who-exactly-is-a-school-official-anyway/)

### Inferences
- A model that writes an evaluative sentence about one student's process, shown beside the grade box, is hard to argue out of Annex III 3(b). The "preparatory task" route is the only plausible exemption, and it is closed if the output profiles the student — which a characterisation of how an individual works plausibly is. A provider taking that route must document the reasoning and register.
- A deterministic summary sits outside this entirely to the extent it is not an "AI system" in the Act's sense: fixed rules written by people, no inference. That is a regulatory advantage of rule-based text that is independent of its accuracy advantage. (Legal characterisation is for counsel; this is a design-level observation.)
- The Act writes automation bias into law. A high-risk system must be shipped with measures that help the teacher resist over-reliance; section 4 shows that explanations and human review do not do that on their own.
- The data-flow question is separate from the modality question. Sending a student's record — their own sentences, their reasons, their answers — to a model provider is processing of identifiable pupil data under any of these regimes, whether the output is a summary, a question or a phrase. Each additional LLM feature over the record widens that flow; a deterministic feature adds none.
- The DfE training prohibition and the "never used to train models" promise align; any LLM feature needs a provider contract that guarantees it.
- The 2027 date moves the deadline, not the direction. A product adopted by European institutions in 2026–27 will be asked the Annex III question during procurement regardless.

### Gaps
- The Official Journal text of Regulation (EU) 2026/1744 was not read; dates are from law-firm client alerts, which agree with one another.
- Whether a *rule-based* summariser falls outside the Act's definition of an AI system, and whether an LLM summary beside a grade is "evaluating learning outcomes" or a "preparatory task", are legal questions with no retrieved authoritative interpretation or Commission guideline specific to education.
- Recital 56 and the Article 5 prohibition on emotion inference in education were not re-read in this pass.
- Jisc guidance was not retrieved. The US Department of Education's 2023 report could not be fetched from ed.gov; the 2025 federal guidance on AI use was not reviewed.
- No enforcement action or regulator decision concerning AI-written summaries of students was found.

---

## 7. Hybrid patterns and their evidence

### Takeaway
The best-evidenced hybrid is **code computes every fact, the model (if any) only phrases verified facts through a bounded interface**: numeric error 0.7% against 11–54% for one-call generation on the same 2025–26 models, with errors returning as soon as comparison, ranking or attribution is handed back to the model. Phrase-level links to sources have one strong result (70% versus 12.5%). "Questions, not verdicts" has a positive general result and no education evaluation. Extractive-versus-abstractive for student records has no retrieved evidence.

### Cited Findings

**Deterministic facts, LLM only phrasing**

- Cheng, Han & Sun (May 2026 preprint), "let code own recurring analysis, and let LLMs express verified facts within bounded interfaces": deterministic layers compute comparisons, rankings and attributions; a single bounded LLM call writes the text. **Numeric error averaged 0.7% (worst model 2.0%)** against 11.0–54.2% for one-call zero-shot on the same six models (*GPT-5 nano, GPT-4o mini, GPT-OSS-20B/120B, Claude Haiku 4.5, Claude Sonnet 4.6*) — [Cheng et al. 2026](https://arxiv.org/html/2605.29652)
- Layer-replacement tests in the same paper show which jobs cannot be given back to the model: **comparison → numeric error rises to 16.9%; attribution → unsupported attributions 24.5% (8.6–43.6% by model); ranking → selection-rule mismatch 65.8%**. An LLM-generated *writer interface* reintroduced errors even when every upstream fact was deterministic — [Cheng et al. 2026](https://arxiv.org/html/2605.29652)
- The full pipeline kept instruction-compliance error (wrong thing selected or unsupported attribution) below 3%; few-shot one-call baselines had 68.6% selection error — [Cheng et al. 2026](https://arxiv.org/html/2605.29652)
- Rule and template systems make fewer semantic errors than neural and LLM generators on the same inputs — [Huidrom et al., INLG 2024](https://aclanthology.org/2024.inlg-main.47/)
- LLM writes the rules offline; the shipped generator contains no model (search excerpt only) — [Warczyński et al. 2025](https://arxiv.org/html/2502.20609v1)

**Every sentence links to its source**

- Phrase-level provenance links: 70% versus 12.5% correct answers on hallucinated summaries, and faster; 12 of 159 generated links were wrong — [Traceable Text, UIST 2024](https://arxiv.org/html/2409.13099v1)
- Sources shown with an answer cut agreement with incorrect answers by ten points; people who clicked were more accurate and slower — [Kim et al., CHI 2025](https://arxiv.org/html/2502.08554v1)
- Citations raise trust even when random; trust falls only when they are checked — [Ding et al., AAAI 2025](https://arxiv.org/abs/2501.01303v1)
- Teachers shown LLM reports asked for traceability and source citations unprompted — [Davalos et al. 2025](https://arxiv.org/html/2509.03741)

**Rules the teacher can read**

- A layer exposing the if-then rules behind each highlight; educators agreed the rules should be defined by the teacher and wanted them visible; students, once they understood them, found them useful, though several preferred the rule explained inside each layer rather than on a separate one — [Martinez-Maldonado et al., CHI 2020](https://www.cti.espol.edu.ec/sites/default/files/docs_pdf/From%20Data%20to%20Insights.pdf)

**The machine asks; it does not conclude**

- AI-framed questions improved people's discernment over causal explanations (N = 204) — [Danry et al., CHI 2023](https://www.media.mit.edu/publications/don-t-just-tell-me-ask-me-ai-systems-that-intelligently-frame-explanations-as-questions-improve-human-logical-discernment-accuracy/)
- In education the nearest test is weak: instructors doubted the quality of LLM-generated (GPT-3.5-turbo) questions to ask students about their AI use, and doubted they could separate understanding from over-reliance; the feature was a preliminary probe, not evaluated with students — [Editrail](https://arxiv.org/html/2601.20085v1)

**Human first, machine separately**

- The parallel model — human and AI assess independently, only discrepancies are surfaced — is the arrangement Ofqual identifies as avoiding anchoring — [Ofqual 2026](https://www.gov.uk/government/publications/principles-of-ai-use-in-marking/principles-of-ai-use-in-marking)

**Deterministic process view instead of any summary**

- A deterministic timeline of what the student did with the AI more than doubled instructors' accuracy over reading raw logs (0.79 versus 0.31) at no time cost — [Editrail](https://arxiv.org/html/2601.20085v1)

### Inferences
- The layer-replacement result is the single most transferable finding for a decision-log tool: the tasks that fail when given to a model — comparing, ranking, attributing cause — are exactly the tasks a process summary performs ("mostly their own", "the key decision was", "because the AI suggested it"). Those must stay in code. What can be delegated is wording, and for a record whose facts are few and typed, wording is the part templates already handle.
- So the marginal benefit of an LLM phraser over good templates is fluency and variety; the marginal cost is a nonzero error rate (0.7% on average and 2% for the worst model is small, not zero, across a class and a term), a model in the reading path beside a grade, a regulatory question, a data flow, and version drift. For a grading surface the trade is unfavourable; for a student-facing, ungraded explanation it is more defensible.
- Extractive beats abstractive on first principles for this record: the student's own sentences (a reason for a cut, an answer to the agent) are the evidence. Quoting them with a link to the event has zero faithfulness risk in content; the remaining risk is *selection* — which quotes — and selection can be a deterministic rule (the reasons under the word threshold, the answers to agent questions, the reason given for taking a starting idea).
- Selection is where bias re-enters any modality. A deterministic summary that always leads with "took N from the AI" anchors as surely as a model would. Ordering and what is on the first line need the same care as wording; a fixed order, the same for every student, is at least equal treatment.
- Links work when checking is cheap. For an event log this is unusually easy: every clause of a rule-generated sentence has an exact set of source events, so the link can be perfect (no 12-in-159 wrong links) and the check can be a hover that shows the events in place.
- Questions for an oral defence generated deterministically from the record already implement "questions, not verdicts" without a model. An LLM would add fluency and variety there too, and the one education probe says instructors doubted LLM-generated questions.
- If an LLM is ever used over this record, the evidence supports this order of preference: (1) offline, to help write or review rules; (2) at run time on the student's side only, never in the instructor's grading view; (3) phrasing verified facts through a fixed interface with every clause linked; and never (4) selecting, comparing, ranking or attributing.

### Gaps
- No head-to-head study of **extractive versus abstractive** summaries of student records for teachers was found, nor a general 2024–26 comparison with human-annotated faithfulness rates. One lead not read: a 2026 preprint on how well LLMs substantiate claims with verbatim quotes in clinical text.
- No evaluation of "LLM proposes questions for the teacher to ask" in assessment with outcome measures (did the viva go better; did grades change) was found.
- The deterministic-plus-bounded-writer result is one preprint in health text. No replication in education, and none on decision/event logs.
- No study compares a templated sentence, an LLM-phrased sentence of the same facts, and a chart of the same facts on teacher interpretation or grading. This is the experiment the design question actually needs.
- No evidence was found on whether teachers *prefer* or *trust* templated prose less because it reads as stiff, in a grading context.

### Comparison table (synthesis — inference from the findings above, not a cited result)

Evidence strength is noted in brackets: [strong] = controlled study with effect size on a relevant population; [moderate] = controlled but different population or small n; [weak] = qualitative, pilot or by analogy.

| Modality | Faithfulness risk | Interpretation benefit | Bias risk beside a grade | Fit for a grading context |
|---|---|---|---|---|
| **Numbers only** (deterministic counts, "14 of 17", a meter) | None in generation: exact by construction. Risk is in what is counted and how it is defined. | Fast to scan; weak on *why* and on sequence. Lookup is where plain presentation is already adequate (Shao: no speed gain from stories). [moderate] | A number is the classic anchor. Untested for neutral process counts; a detector percentage moved scores 13–20 points of 100. [strong for scores/labels, by analogy for counts] | **Good**, if counts are neutral facts, defined on the page, and not presented as a score. Keep them out of colour-coded "risk" styling. |
| **Plain chart / dashboard** (exploratory) | None in generation. | Poor for non-experts: attention spreads over axes and legends; raw logs gave 0.31 accuracy with false confidence. [moderate] | Low as an anchor, but mis-reading is common and confident. | **Weak alone.** Acceptable as on-demand detail behind a summary. |
| **Annotated visual / data story** (rule-based title, highlights, one message per layer) | Low: rules decide highlights. Fails when the title *interprets* ("balanced") — teachers disputed it; missed highlights mislead. | Higher accuracy (r ≈ 0.3) at the same speed; titles and annotations do most of the work; helps low-literacy readers most; too much guidance hurts. [strong for general readers, weak for teachers] | Moderate: a prescriptive title steers. Highlight styling is itself an effect (red highlighting: d ≈ −1.9 in one vignette study). | **Good**, with titles that count rather than judge, rules the teacher can read, and restrained emphasis. |
| **Templated prose** (rule-based NLG, the current one sentence) | Lowest of any prose: fewest semantic errors of all generator types. Risk is in rule coverage and stiffness, not falsehood. | Text matched graphs for decisions; text + graphic beat either (+44%). Weaker than human-written text on narrative flow. [moderate, non-education] | Present but controllable: wording and order are fixed, identical for every student, auditable. Evaluative adjectives would import bias. | **Best fit.** No model in the grading path; outside the AI-system question; every clause maps to exact events. Extend with more templates rather than a model. |
| **Extractive** (the student's own sentences, quoted, linked to the event) | Near zero in content. Risk is selection (which quotes) and truncation. | Shows quality of reasoning that counts cannot; lets the teacher judge the words themselves. No direct evidence retrieved. [weak] | Low to moderate: selection can skew. A fixed selection rule (thin reasons, answers to the agent, reason for taking a start) treats all students alike. | **Very good**, with deterministic selection and a link to the event in context. |
| **LLM phrases deterministic facts** (code computes, model only words them, bounded interface) | Low but not zero: 0.7% numeric error average, 2% worst model; rises to 17–66% the moment comparison, attribution or ranking is delegated. Drifts with model version. [moderate, one preprint, health domain] | More fluent and varied than templates; no evidence it improves teacher decisions over templates. | Fluent prose reads as authoritative; explanations increase deference to wrong outputs. A model is now in the path beside the grade. | **Poor for the instructor's grading view** (small gain, new risk class, regulatory and data-flow cost). **Possible for ungraded, student-facing wording.** |
| **LLM abstractive summary of the log** | Highest: 14–28% of sentences wrong on average in dialogue summaries (2023 models; best model 4–14%); 11–54% numeric error from structured data in one call (2025–26 models); omissions about twice hallucinations; errors cluster on thin topics and at the end; run-to-run and version-to-version variation. No measured rate for student records exists. | Reads well; teachers in pilots found such summaries useful *and* asked for fact-checking. No accuracy-of-interpretation evidence. [weak] | High: a negative machine characterisation is the kind that survives review (harsh AI mark: +22% residual error); expertise does not protect; graders under-report the influence. | **Not fit.** Fails the no-AI-judgement rule by construction (selection and characterisation are judgements). |
| **LLM summary with sentence-level source links** | As above for generation; links add a route to catch errors (70% vs 12.5%) but ~8% of links were wrong and unread citations raise trust regardless. | Helps most when the summary is wrong and the reader checks; checking costs time. [moderate, non-teacher populations] | Still high; the citation itself is a trust cue even when it does not support the claim. | **Not fit for grading.** Better than unlinked if an LLM summary exists anywhere, but it mitigates rather than removes the problem. |
| **LLM proposes questions, not verdicts** | A bad question wastes time but asserts nothing false about the student — unless the question presupposes a fact. | Questions improved discernment over explanations in general reasoning (N = 204); instructors doubted LLM question quality in the one education probe. [moderate general, weak education] | Lower than a verdict; a leading question can still frame the student ("why did you rely on…"). | **Conditionally acceptable** if questions are checked against deterministic facts; a deterministic generator from the record already achieves this with no model. |
| **LLM score, label or flag** | Stable within a version when rubric-bound (ICC up to 0.96), unstable holistically (ICC as low as 0); .47–.56 correlation with humans; severity shifts up to 133/1000 across versions. | Reduces perceived workload, not time. [weak] | Highest: direct anchor; ~half of a planted error survives review; 87% detector label cost 13–20 points. | **Excluded.** Contradicts deterministic checks, Ofqual's position on sole/anchoring marking, and Annex III exposure. |
