# Teacher-facing learning analytics dashboards: what instructors can interpret from summarized student activity, and which summary designs change what teachers do

Research notes, compiled 9 Dec 2026. Evidence labels used throughout:

- **[F]** foundational, published before 2023 · **[R]** recent, 2023–2026
- **[K-8 RT]** finding comes from primary or middle-school real-time classroom orchestration (transfers less to a higher-education instructor reading 30–200 records after the fact)
- **[HE]** higher education · **[US]** includes upper-secondary
- **[measured]** behavioural or outcome measure · **[self-report]** perceptions only · **[opinion]** design argument · **[preprint]** not peer reviewed at time of reading
- "Read in full" means I extracted and read the paper's text; "abstract" means I read only the abstract or index record; "search-level" means I saw only a search summary and could not open the source.

One attribution correction for the report writer: the brief groups "mirroring vs alerting vs advising" under van Leeuwen. Two of the three key experiments are hers (2019, 2022). The 2023 in-classroom comparison of a mirroring and an alerting-and-guiding dashboard is by Kasepalu, Chejara, Prieto and Ley, not van Leeuwen.

---

## 1. What do systematic reviews and meta-analyses conclude about learning analytics dashboards for teachers? Do they change teacher action or student outcomes, and by how much?

### Takeaway
Every review from 2017 to 2025 reaches the same conclusion: dashboards are mostly prototypes and pilots evaluated by asking users what they think, and there is no pooled estimate of their effect on teaching or learning. No meta-analysis of teacher-facing dashboards exists; the handful of primary studies that measured teacher behaviour or student outcomes show real but conditional effects, and the strongest causal result is from middle-school real-time tutoring classrooms.

### Cited Findings

**Reviews**

- [F] Schwendimann et al. (IEEE TLT, 2017; 346 papers screened, 55 analysed, covers teacher and student dashboards): "most studies are exploratory and proof-of-concept"; the review calls for "longitudinal research in authentic settings and studies that systematically compare different dashboard designs." (abstract) — [Schwendimann et al. 2017](https://doi.org/10.1109/TLT.2016.2599522)
- [F] Bodily & Verbert (IEEE TLT, 2017; 945 retrieved, 93 analysed; student-facing systems only): experiments on behaviour, achievement and skills "are needed to add to the small existing body of evidence"; recommends propensity-score methods because usage is self-selected. (abstract) — [Bodily & Verbert 2017](https://doi.org/10.1109/TLT.2017.2740172)
- [F] Jivet et al. (LAK 2018; learner-facing): "very few dashboard evaluations take into account the educational concepts that were used as a theoretical foundation for their design", and "comparison with peers, a common reference frame … was not perceived positively by all learners." (abstract) — [Jivet et al. 2018](https://doi.org/10.1145/3170358.3170421)
- [F] Matcha et al. (IEEE TLT, 2020): existing dashboards "are rarely grounded in learning theory, cannot be suggested to support metacognition, do not offer any information about effective learning tactics and strategies, and have significant limitations in how their evaluation is conducted and reported." (abstract) — [Matcha et al. 2020](https://doi.org/10.1109/TLT.2019.2916802)
- [F] Verbert et al. (LAK 2020) is a research agenda from a 2019 expert workshop, not an effect synthesis; it describes the shift to participatory design and theory-grounding. (abstract) — [Verbert et al. 2020](https://doi.org/10.1145/3375462.3375504)
- [R][HE] Kaliisa, Jivet & Prinsloo (Int. J. Educ. Technol. High. Educ., 2023) is the only systematic review I found devoted to **teacher-facing** dashboards: 1,968 articles retrieved, 50 included (published 2012–2021). Read in full. Findings — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6):
  - "most dashboards are designed to increase teachers' awareness but with limited actionable insights to allow intervention."
  - Maturity: 23 pilots, 19 high-fidelity prototypes, 2 paper prototypes; only 6 of 50 were in "authentic and continuous live usage" at classroom or institutional level.
  - Evaluation methods: surveys (22 studies), interviews (20), log analysis (12), observation (5), pre/post-test (4). "most studies analyzed had a very small sample size of teacher participants, with some studies having only one teacher."
  - Evaluation level (Kirkpatrick; a study can count at several levels): reaction 33, teacher learning/insight 11, teacher behaviour 9, results (student performance, satisfaction, attrition) 11.
  - "the existence of only one experimental study evaluating the impact of teacher dashboards on students' final learning outcomes suggests that causal inferences cannot be made from existing teacher dashboards literature."
  - Only 5 of 50 named a theoretical underpinning; only 1 treated privacy as a design requirement; teachers were involved in design in about half the studies but almost always only at the needs-exploration stage (2 papers went further).
- [R] Kaliisa et al., "Have learning analytics dashboards lived up to the hype?" (LAK 2024; 38 studies; read in full). It is about effects on **students'** outcomes — 78.9% of the studies targeted students only, 10.5% students and teachers, 68.4% were in higher education — and states that "Dashboards designed to improve teaching and instructors' outcomes were not within the scope of this study." Findings — [Kaliisa et al. 2024](https://doi.org/10.1145/3636555.3636884) ([preprint text](https://arxiv.org/abs/2312.15042)):
  - Achievement: negligible effect in 14 studies (41.2%), small in 12 (35.3%), medium in 3 (8.8%), large in 5 (14.7%) (Cohen's d, converted by the authors).
  - The medium and large effects are mostly artefacts: user-versus-non-user comparisons, or dashboards bundled with another intervention. "our systematic review did not include a single well-powered controlled study that assessed a LAD with properly randomised samples." "all studies that reported large effect sizes were underpowered with small sample sizes except [one] which had a sample size of 373; studies with small or no effect size had sample sizes of 3188 … and 813."
  - One of the three medium-effect studies "used the dashboard to alert the teacher to help the students. As such, the effect size is mostly a measure of the magnitude of the effect of teacher intervention."
  - Design mix: 57.9% quasi-experimental, 9 RCTs (23.7%), 6 single-group.
  - Participation is the one outcome with "a relatively substantial impact": 9 studies, 5 with medium or large effects. Motivation (6 studies) and attitudes (8 studies) were mostly non-significant, negligible or small.
  - A meta-analysis was planned and abandoned "due to missing information in the analysed studies, the different design and confounding variables."
  - Headline: "there is no evidence to support the conclusion that LADs have lived up to the promise of improving academic achievement."
- [R] Kaliisa et al. 2024 also report an earlier review of 56 studies applying learning analytics to self-regulated learning in which "only 46% of the studies demonstrated a positive impact on learning." — [Kaliisa et al. 2024](https://arxiv.org/abs/2312.15042)
- [R] Cabral, Pinto & Gonçalves (Discover Education, 2025; 21 studies of AI-powered dashboards, 2013–2024): recurring limits are "small-scale evaluations, limited causal evidence linking predictions to interventions, and weak deployment in real classroom contexts"; privacy, bias and explainability "insufficiently addressed." (abstract) — [Cabral et al. 2025](https://doi.org/10.1007/s44217-025-00964-y)

**Primary studies that measured teacher action or student outcomes**

- [F][K-8 RT][measured] Lumilo (Holstein, McLaren & Aleven, AIED 2018): 343 middle-school students, 18 classrooms, 8 teachers, 4 schools; classrooms randomly assigned to three conditions, stratified within teacher; 286 students analysed with hierarchical linear models after two class sessions with an AI tutor. Students learned more when the teacher had real-time analytics than under business as usual, and more than with glasses that showed no analytics ("part of Lumilo's benefit was due to its real-time analytics, and part of it was due to the mere use of the glasses"). Mechanism: teachers "tended to spend much more of their time working with students coming in with lower initial knowledge", and those students gained more, narrowing the gap. Described by its authors as the first experiment showing real-time teacher analytics improve student learning. (Read in the authors' 2021 summary and 2019 design paper.) — [Holstein & Aleven 2021](https://arxiv.org/abs/2104.01266); [Holstein, McLaren & Aleven 2019](https://doi.org/10.18608/jla.2019.62.3); original: [AIED 2018](https://doi.org/10.1007/978-3-319-93843-1_12)
- [F][K-8][measured] Xhakaj, Aleven & McLaren (EC-TEL 2017): quasi-experiment, 5 middle-school teachers, 17 classes; a tutor dashboard changed what teachers knew about their students and what they put in lesson plans. (search-level and index summary) — [Xhakaj et al. 2017](https://doi.org/10.1007/978-3-319-66610-5_23)
- [F][HE][measured, correlational] OU Analyse, a weekly at-risk prediction dashboard for distance-university tutors:
  - 59 teachers, 9 courses, 1,325 students: each additional 10% of course weeks in which the teacher opened the dashboard was associated with 7.4 times the odds of a student completing and 7.5 times the odds of passing (logistic regression; AUC .737 for the completion model). Seven of the 59 teachers never opened it. Usage was the teacher's choice, so this is not causal. (read in full) — [Herodotou et al. 2019, ETR&D](https://doi.org/10.1007/s11423-019-09685-0)
  - 559 teachers (189 with access), more than 14,000 students, 15 undergraduate courses: the teachers whose students benefited most were those who made "average" use — opened it in 10–40% of course weeks — "and intervened with students flagged as at risk"; their students did significantly better than the same teachers' students the year before. (abstract) — [Herodotou et al. 2019, BJET](https://doi.org/10.1111/bjet.12853)
  - An earlier roll-out (240 teachers, 10 modules, 17,033 students) found teachers "endorse the use of predictive data to support their practice yet in diverse ways" and lacked intervention strategies. (abstract) — [Herodotou et al. 2017](https://doi.org/10.1145/3027385.3027397). A conference slide deck from the same team reports that 8 of those 10 modules showed no difference or a negative picture (search-level; weak source) — [slides](https://de.slideshare.net/Thea24/lak2017-herodotou-christothea)
- [F][K-8 RT][measured] Dutch primary classrooms using adaptive practice software:
  - 38 teachers, 38 mathematics lessons: teachers consulted the dashboard on average 8.3 times a lesson; task and process feedback most often followed; teachers who consulted more "activated more and more diverse pedagogical knowledge … and, consequently, gave more and more diverse feedback." (abstract) — [Molenaar & Knoop-van Campen 2019](https://doi.org/10.1109/TLT.2018.2851585)
  - 45 teachers, one 50-minute lesson each: 8.53 consultations per lesson on average (SD 8.34); **8 of 45 never looked**; among those who did, feedback followed 77% of consultations; dashboard-prompted feedback was only 13% of all feedback given. Age, experience, gender and self-efficacy did not predict use. (read in full) — [van Leeuwen et al. 2021](https://doi.org/10.18608/jla.2021.7325)
  - 35 classrooms: feedback given after a dashboard consultation was split evenly between task and process feedback, whereas feedback prompted by the teacher or by students' questions was mostly task feedback, "especially … for low-ability students" — an "equalizing effect." (abstract) — [Knoop-van Campen, Wise & Molenaar 2021](https://doi.org/10.1080/10494820.2021.1931346)
  - 65 lessons: teachers who interleaved dashboard-prompted feedback with their own ("mixed" pattern) gave more effective types of feedback than those who did it in one block. (abstract) — [Knoop-van Campen & Molenaar 2020](https://doi.org/10.14786/flr.v8i4.641)
  - [R] 25 teachers: dashboard-prompted feedback "mainly consisted of task and process feedback and was mostly provided in the later phases of the lessons." (abstract) — [Van Kessel et al. 2026](https://doi.org/10.1016/j.compedu.2026.105615)
- [F][HE RT][measured] MTFeedback (Martinez-Maldonado et al.): 95 university students, 3 teachers, two sets of six sessions; automatic notifications about small-group work "help the teacher direct their attention more effectively." A later paper summarises its mirroring-versus-alerting comparison as: "only in the alerting condition, the teachers' feedback significantly influenced students' achievement." — [Martinez-Maldonado et al. 2015](https://doi.org/10.1109/TLT.2014.2365027); summary in [van Leeuwen & Rummel 2022](https://doi.org/10.1007/s42010-022-00156-9)

### Inferences
- The reviews most often cited for "dashboards don't work" (Kaliisa 2024, Bodily & Verbert, Jivet, Matcha) are about student-facing dashboards. For teacher-facing ones the correct statement is "almost untested", not "tested and found ineffective."
- Where a teacher dashboard did move an outcome, the route was always the same: it redirected the teacher's attention to particular students, and the teacher then did something (Lumilo, OU Analyse "and intervened", MTFeedback). The Kaliisa 2024 remark that one study's effect "is mostly a measure of the magnitude of the effect of teacher intervention" says the same thing from the other side.
- The OU Analyse dose pattern (moderate, sustained use plus intervention beats both non-use and heavy use) suggests the benefit comes from periodic checking tied to action, not from time spent on the dashboard.

### Gaps
- No meta-analysis of teacher-facing dashboards exists; Kaliisa, Jivet & Prinsloo (2023) explicitly call for one.
- I could not retrieve the AIED 2018 paper itself, so I have no standardized effect size for the Lumilo learning gain — only the direction and the design.
- I did not verify the student-learning result of Xhakaj et al. (2017).
- A search result pointed to an umbrella review of 17 systematic reviews (2015–2025) on dashboards and teaching practice, and an EDULEARN 2025 review of teacher dashboards 2020–2024; I could not open either, so neither is used here.

---

## 2. How do teachers actually make sense of dashboards? Where do they misread, over-read or ignore indicators? What is the evidence on time-to-insight and on how many indicators a teacher can use?

### Takeaway
Teachers read a dashboard by comparing it with what they already believe about a student and with whatever reference point is to hand; without a reference point or a way to check the reading, they wait rather than act. A dashboard reliably raises teachers' confidence, but it raises accuracy only when it points at something specific — and teachers cannot tell from the inside how shallow their own reading is.

### Cited Findings

**The process**

- [F][HE][self-report] Wise & Jung (5 instructors at a large US private university; classes of about 20–75; interviews after a semester of use; read in full) — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4):
  - Instructors arrived with "general areas of curiosity", not questions; questions formed while looking.
  - Interpretation was two activities: "reading data to identify noteworthy patterns and explaining their importance in the course using contextual knowledge."
  - **Reference points.** Instructors "did not always have a sense of what 'normal' was"; zero "was one of the few absolute reference points available", so they compared students with each other. The authors warn: "In a class with low overall engagement, even students doing more than average may not be doing enough."
  - **Wait and see.** Actions were often "ones they were considering taking in the future, rather than ones they had actually completed"; the holding pattern came from "a missing reference point for comparison" or the "absence of triangulating information." One instructor: "I'm really not sure [what this means] because I don't know what normal is."
  - Instructors "commonly triangulated the analytic data with other sources."
  - Reading was affective as well as cognitive (surprise, disappointment).
  - No instructor systematically checked whether an action had worked.
  - The authors suggest "providing access to full data from prior courses" as a reference point.
- [F][HE][self-report] Li, Jung & Wise (13 instructors with analytics experience): experienced users ask goal-oriented, problem-oriented and instruction-modification questions; they read data by "developing expectations about the answers the analytics would provide" and by "making comparisons to reveal student diversity, identify effects of instructional revision and diagnose issues"; the learning-curve problems come back whenever "they were not able to develop a routine of analytics use." (abstract) — [Li, Jung & Wise 2021](https://doi.org/10.1145/3448139.3448172)
- [F][K-8 RT] Teachers "activated existing knowledge about students and the class to interpret dashboard information." (abstract) — [Molenaar & Knoop-van Campen 2019](https://doi.org/10.1109/TLT.2018.2851585)
- [R][HE][self-report] AlZoubi & Baran (15 engineering instructors, grounded theory): prior experience and teaching beliefs shape how a dashboard is used and what follows; model of pre-use, use, post-use. (abstract) — [AlZoubi & Baran 2024](https://doi.org/10.18608/jla.2024.7961)
- [F][K-8] Campos et al. (9 middle-school mathematics teachers and 9 instructional coaches, think-aloud): "emotional, analytical, and intentional responses inform educators' sensemaking", and role determines what is seen. (abstract) — [Campos et al. 2021](https://doi.org/10.18608/jla.2021.7113)

**Where reading goes wrong**

- [F][K-8, simulated][measured] van Leeuwen, Rummel & van Gog (53 pre-service and in-service primary teachers; 8 vignettes of a class of 5 pairs; mirroring vs alerting vs advising; no time pressure; read in full) — [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x):
  - Detection of the problem group did not differ: 6.50, 6.82 and 7.11 of 8 correct, F(2,50) = 1.68, p = .12.
  - Even when the right group was picked, the *kind* of problem matched the designers' intent in only 69.5%, 73.2% and 76.9% of cases (n.s.).
  - Confidence was high in all conditions (about 7.1–7.6 of 10) and did not track quality: "teachers were equally confident of their judgement, which might mean that teachers are unaware of the depth of their interpretation."
  - Mirroring users cited more evidence but stayed at description; advising users interpreted more (evidence: F(2,50) = 5.82, p = .005, η² = .189; stance: F(2,50) = 5.07, p = .01, η² = .17).
  - Advising users "did not just accept the dashboard's interpretation without consideration, and they sometimes adjusted or disagreed with it."
  - The paper's reading of prior experiments: mirroring "can lead to different types of inferences, and not always to a correct prioritization of which group is most in need of help. A common thread seems to be that teachers do experience more confidence in their judgement."
- [F][measured] An earlier experiment by the same group: with analytics, teachers were no better at detecting problematic groups, but they offered more support overall and aimed it more specifically at groups with problems. (search-level paraphrase of the university record; not a quotation) — [van Leeuwen et al. 2015](https://research-portal.uu.nl/en/publications/teacher-regulation-of-cognitive-activities-during-student-collabo/)
- [R][US, in class][measured] Kasepalu et al. (24 teachers, six Estonian schools — middle, upper-secondary, vocational): in every condition teachers "were more prone to answer 'yes'" to statements that collaboration was going well — "this perception may not have been entirely accurate"; this optimism bias was smallest with the alerting-and-guiding dashboard (response bias −18.8 falling to −8.5; the between-condition difference was not significant, F = 0.7, p = .42). Teachers were "generally quite confident" in every condition (ceiling). (read in full) — [Kasepalu et al. 2023](https://doi.org/10.1007/s11412-023-09414-z)
- [F][HE] Brown (5 introductory-physics instructors, 3 institutions): instructors "were stymied by a lack of clarity on how data is assembled and imbued with meaning, which limited their own sensemaking", felt the displays "undermined their existing pedagogical strategies", and worried the dashboards collected data about *them*. (abstract) — [Brown 2020](https://doi.org/10.1080/13562517.2019.1698540)
- [F][HE] After four years of institutional use, "some teachers' understanding of [the tool] was either limited or inaccurate. Teachers were found to have wrong or lack of understanding of specific features." (read in full) — [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725)
- [F][K-8 RT] A misfired flag corrected by context: a "system misuse — Abusing hints?" alert turned out to be a colour-blind student who could not see the tutor's red/green feedback; the teacher doubted the flag because it "was out of character." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
- [R][preprint] With final code plus raw AI chat logs, participants *believed* they understood students' AI use far better than a quiz showed (accuracy 0.31); the authors conclude raw histories "may create a false sense of confidence." — [Zhang et al. 2026 (Editrail)](https://arxiv.org/abs/2601.20085)

**What teachers want to see**

- [F][K-8 RT] In card-sorting with middle-school teachers, "Seeing students' thought processes" was preferred over most other wishes, while "Knowing whether students really know something" — the mastery estimate most tutor reports lead with — "ranked lower than most other common superpower ideas." All teachers wanted positive information too, "not just negative information." All "expressed strong discomfort with the idea of a computer making judgments about students' motivation (e.g., 'carelessness')." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)

**Time and number of indicators**

- [F] Reading a five-group dashboard vignette took 59–69 seconds on average and fell steeply with practice across eight trials (F(1,50) = 93.21, p < .001, η² = .68). Mirroring users opened more indicators per vignette (5.70) than alerting (4.24) or advising users (4.63); F(2,50) = 5.03, p = .01. — [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x)
- [F][K-8 RT] In live lessons teachers glance about 8 times per lesson. — [Molenaar & Knoop-van Campen 2019](https://doi.org/10.1109/TLT.2018.2851585); [van Leeuwen et al. 2021](https://doi.org/10.18608/jla.2021.7325)
- [F][K-8 RT] Teachers "strongly preferred to keep these indicators visually simple, displaying a single graphical symbol above each student's head … to avoid information overload", with "brief elaborations on-demand." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
- [R][preprint] Process visualisation did not save time: about 14 minutes per task set with either tool (815.75 s vs 841.75 s, n.s.), but accuracy rose from 0.31 to 0.79. — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
- [F][HE] Log data on dashboard use is itself thin: it does not show "the [tool] features teachers accessed and the amount of time they spend on the system." — [Herodotou et al. 2019](https://doi.org/10.1007/s11423-019-09685-0)

### Inferences
- Confidence is not evidence of comprehension. Three independent studies (van Leeuwen 2019, Kasepalu 2023, Editrail 2026) show teachers confident at ceiling while accuracy varies; any evaluation of an instructor view that relies on "did you find it clear?" will overstate it.
- A decision ledger sits unusually close to what Holstein's teachers ranked first ("thought processes") and far from what they ranked last (a mastery score). That is a point in favour of showing decisions and reasons rather than a derived score.
- For a record with no natural "normal" (how many dropped alternatives is enough?), instructors will fall back on comparing students with each other unless a criterion is on the screen. A pass/fail check is an absolute reference point of exactly the kind Wise & Jung's instructors lacked.
- Teachers override a flag when it contradicts what they know of the student. With 30–200 students an instructor often has no such knowledge, so flags will be taken more literally than in the K-8 studies — a reason to keep flag wording interrogative and the evidence one click away.

### Gaps
- No study measures how many indicators an instructor can use for after-the-fact review of individual students; the only numbers are from real-time K-8 settings (one symbol per student; 4–6 indicators opened per vignette).
- No study times how long an instructor needs to reach a defensible reading of one student's process record, or how that scales to 30–200 students.
- I found no direct evidence on teachers systematically *ignoring* particular indicators beyond non-use of the whole tool.
- Mandinach & Gummer supply a framework, not misreading rates (see §4). The empirical study usually cited for teachers' data-interpretation errors (Means et al., 2011, US Department of Education) was not retrieved.

---

## 3. Which specific design moves have evidence behind them?

### Takeaway
The best-supported move is pointing: an alert or advice that names who to look at and why, backed by the raw evidence, improves interpretation and reduces workload — and improves detection when time is short. Explanatory text beside a chart has eye-tracking support, especially for less data-literate teachers. Sorting, ranking, small multiples and class-norm comparison have essentially no controlled evidence for teachers.

### Cited Findings

**Alerting and advising versus a plain overview ("mirroring")**

- [F][K-8, simulated][measured] With no time pressure, alerting and advising did not improve detection, speed, effort or confidence over mirroring (n = 53); advising improved the interpretive stance. — [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x)
- [F][K-8, simulated][measured] **Under time pressure** (35 teachers; read in full), advising beat mirroring: correct detection 7.50 vs 6.65 of 8 (t(33) = −2.93, p = .006, d = 0.99); reported cognitive load 2.77 vs 4.52 (d = 1.89); confidence 7.94 vs 6.74 (d = 1.05). The companion interviews (n = 10) tie acceptance of advice to the teacher's need for control: advising dashboards are welcome when the situation is demanding and read as a threat to autonomy when it is not. — [van Leeuwen & Rummel 2022](https://doi.org/10.1007/s42010-022-00156-9)
- [R][US, in class][measured] Kasepalu et al. (24 teachers; 19 with a mirroring dashboard, 12 with alerting-and-guiding; unpaired tests, small voluntary sample; read in full) — [Kasepalu et al. 2023](https://doi.org/10.1007/s11412-023-09414-z):
  - Situational-awareness sensitivity rose from −0.05 with no dashboard to 1.9 with mirroring (F = 22.1, p < .001).
  - Workload (0–100 scale) fell from 35.6 (none) to 30.4 (mirroring) to 24.4 (alerting-and-guiding); F = 4.18, p = .046; none vs alerting d = 1.6; mirroring vs alerting d = 1.1.
  - Action did not follow the same order: teachers intervened in 45.8% of no-dashboard lessons, 73.7% with mirroring (χ² = 5.62, p = .06) and only 33.3% with alerting-and-guiding. More of the alerting-condition interventions were of the intended, higher-quality kind.
- [F][HE RT][measured] Notifications helped university teachers direct attention; in the mirroring-versus-alerting comparison only alerting led to feedback that affected achievement. — [Martinez-Maldonado et al. 2015](https://doi.org/10.1109/TLT.2014.2365027); [van Leeuwen & Rummel 2022](https://doi.org/10.1007/s42010-022-00156-9)
- [F][K-8 RT][measured] Per-student real-time alerts shifted teacher time to lower-prior-knowledge students and raised their learning. — [Holstein & Aleven 2021](https://arxiv.org/abs/2104.01266)

**"Who needs me now" prioritisation: inform, do not direct**

- [F][K-8 RT][self-report] Teachers "consistently rejected the idea of 'time management' systems that explicitly nudge them to spend less of their time with certain students", but "were highly receptive to technology designs that presented information to help them prioritize their time among students, without attempting to directly recommend specific actions." The same paper notes evidence that "educators' intuitions about which students need the most help … can be limited." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
- [F][HE][self-report] University teachers using a discussion-analytics dashboard in 7 courses over a year (10 interviews): "giving them control/agency over LA tools can favour their adoption", and they want dashboards to move "beyond what things are towards how things should be." (abstract) — [Kaliisa & Dolonen 2022](https://doi.org/10.1007/s10758-022-09598-7)

**Drill-down from indicator to raw evidence**

- [F][K-8 RT][self-report] "Ground automated inferences in 'raw' examples of student-generated artifacts … Showing these example errors is crucial not only in helping the teacher perform further diagnosis, but also in supporting teacher trust … or enabling the teacher to productively 'second guess' system judgments." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
- [R][HE][preprint, self-report] Six instructors shown summary-only views of student–AI sessions rated them useful (M = 4.50 of 5) and trustworthy (M = 4.00), but the main complaint was being unable to verify: "currently I cannot see the student's specific prompt and the AI's specific answer"; they asked for "an option to inspect details for at-risk students." — [Ma et al. 2026](https://arxiv.org/abs/2603.22674)
- [R][HE][preprint, measured] Raw evidence without structure is not enough either: final code plus chat logs gave accuracy 0.31; the same evidence placed on an edit timeline gave 0.79 (12 participants, within-subject, p < .00001). — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)

**Explanatory text and data storytelling beside charts**

- [F][HE][measured, pilot] Echeverria et al. (6 teachers, eye tracking; read in full): of 77 coded remarks, 48% were grounded in the text narratives on the chart, 22% in highlighted data points, 16% in a shaded context area, 12% in the prescriptive title. In the first 60 seconds, decluttered charts with highlighted points and text labels "seemed to be effective in reducing visual clutter and helped teachers focus their attention." The paper proposes generating the highlights from if-then rules tied to the learning design. — [Echeverria et al. 2018](https://doi.org/10.18608/jla.2018.53.6)
- [R][measured] Pozdniakov et al. (23 teachers, eye tracking, quasi-experiment): teachers with high visualisation literacy "adopted complex exploratory strategies and were more sensitive to subtle inconsistencies in the design; while low VL teachers benefited the most from more explicit data storytelling guidance such as accompanying complex graphs with narrative and semantic colour encoding." (abstract) — [Pozdniakov et al. 2023](https://doi.org/10.1145/3576050.3576063)
- [R][measured] Liu, Pozdniakov & Martinez-Maldonado (23 teachers, pupil dilation): data storytelling "can reduce cognitive load, particularly for teachers with lower [visualisation literacy]." (abstract) — [Liu et al. 2024](https://doi.org/10.14742/ajet.8988)
- [R][HE][self-report] Six university writing teachers reviewing student–ChatGPT logs mostly preferred a brief plain-language summary to complex charts; one asked for "three to four sentences outlining the general trend." — [Kim et al. 2024](https://arxiv.org/abs/2405.19691)
- [R][students, not teachers][measured] In an RCT with 117 university students, a proactive generative-AI agent that asked scaffolding questions improved comprehension of analytics charts more than a passive chatbot or static scaffolding, and the gain persisted. — [Yan et al. 2025](https://doi.org/10.1016/j.compedu.2025.105322)

**Class norms versus criterion reference**

- [F][HE] Instructors lacked absolute reference points and defaulted to between-student comparison, with the documented risk that "more than average" is still not enough; prior-cohort data was suggested as a remedy. — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4)
- [F] For learners, peer comparison "was not perceived positively by all." — [Jivet et al. 2018](https://doi.org/10.1145/3170358.3170421)

**Sorting, ranking, trends**

- [R][preprint, self-report] Instructors asked to "rank the student list by different dimensions", to see frequently asked topics and mistakes, and "transition of usage pattern in the time series." Requests, not tested features. — [Ma et al. 2026](https://arxiv.org/abs/2603.22674)

**Explaining automated judgements**

- [F][K-12][measured] Professional development that explained "how AI makes decisions, particularly compared to the human experts" and how it complements teachers reduced science teachers' concerns and improved trust in an AI grading tool. (abstract) — [Nazaretsky et al. 2022](https://doi.org/10.1111/bjet.13232)

**Integration into routine**

- [F][K-8 RT][measured] Feedback quality was higher when dashboard checks were interleaved with ordinary teaching than when done in one block. — [Knoop-van Campen & Molenaar 2020](https://doi.org/10.14786/flr.v8i4.641)

### Inferences
- The value of alerting depends on load. An instructor with 30–200 records and limited marking time is in the "time pressure" condition, where advising had large effects (d ≈ 1–1.9); with a single record and unlimited time the same support bought nothing.
- Kasepalu's intervention result is a caution: lower workload and better awareness can coincide with *less* action. An exception view that reports "nothing flagged" may legitimately end the instructor's attention to a student, so what the flags do not cover matters as much as what they do.
- The evidence favours one sentence of plain text plus a few highlighted items over a chart, particularly for instructors who are not data specialists. A rule-generated summary sentence and flags worded as questions fit the "text narrative + highlighted data points" pattern that attracted 70% of teachers' grounded remarks in Echeverria's pilot.
- "Flag → the specific events behind it → the full replay" is the three-level structure the drill-down evidence supports: an inference, the instances that justify it, then the raw record in context.

### Gaps
- No controlled comparison, for teachers, of sorted or ranked lists against unsorted tables, of small multiples against a table, or of class-norm against criterion-referenced display. These are common design advice without teacher-specific evidence.
- Pozdniakov et al. (EC-TEL 2023) compared single-page and multi-page dashboards by eye tracking; I could not retrieve the result — [Pozdniakov et al. 2023](https://doi.org/10.1007/978-3-031-42682-7_23)
- No study tests rule-based, natural-language summaries of an individual student's record against the underlying ledger for instructor accuracy.
- The mirroring/alerting/advising experiments are all about collaborating groups in real time; none concerns an individual student's record reviewed afterwards.

---

## 4. What are the documented failure modes?

### Takeaway
The failures are consistent and mostly not visual: dashboards produce awareness with no attached action, are barely used or used less each term, show numbers whose construction and "normal" value the teacher does not know, and are judged a success on the strength of users saying they liked them.

### Cited Findings

- **Awareness without action.** Most teacher dashboards "increase teachers' awareness but with limited actionable insights"; the reviewers argue "it is not enough to be 'aware'." — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6). Instructors mostly deferred action. — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4). The term "actionable insight" is itself used loosely and assumes "a rational actor" who simply acts on what is mined. — [Jørnø & Gynther 2018](https://doi.org/10.18608/jla.2018.53.13)
- **Not knowing what to do next.** Tutors given at-risk predictions "raised the need for devising appropriate intervention strategies." — [Herodotou et al. 2017](https://doi.org/10.1145/3027385.3027397)
- **Low and declining use.** Across four years of a university-wide deployment (1,159 teachers, 231 courses) "an average of 35% of teachers and 57% of course chairs accessed" the dashboard; within the 2015/16 presentations "the overall average engagement dropped over time across all faculties", 2017/18 saw a "considerable drop in participation" in some faculties, and "some teachers [were] logging in … only sporadically." Use held up where a faculty built a teaching and intervention strategy around it and used teacher "champions." — [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725). 7 of 59 tutors never opened it. — [Herodotou et al. 2019](https://doi.org/10.1007/s11423-019-09685-0). 8 of 45 primary teachers never looked during an observed lesson. — [van Leeuwen et al. 2021](https://doi.org/10.18608/jla.2021.7325). Difficulties recur when no routine forms. — [Li, Jung & Wise 2021](https://doi.org/10.1145/3448139.3448172)
- **Data literacy.** Mandinach & Gummer define teacher data literacy as "the ability to transform information into actionable instructional knowledge and practices"; a 2024 review notes the framework omitted dispositions toward data use. (search-level) — [2024 review](https://link.springer.com/doi/10.1007/s11092-024-09435-8); [Mandinach, Handbook of Learning Analytics 2022](https://solaresearch.org/wp-content/uploads/hla22/HLA22_Chapter_19_Mandinach.pdf). Of 95 experienced distance-university teachers trained on analytics tools, participants were "skeptical about the perceived ease of use" and "most teachers indicated a need for additional training and follow-up support." — [Rienties et al. 2018](https://doi.org/10.19173/irrodl.v19i5.3493). Lower visualisation literacy means higher cognitive load and more dependence on narrative. — [Liu et al. 2024](https://doi.org/10.14742/ajet.8988); [Pozdniakov et al. 2023](https://doi.org/10.1145/3576050.3576063)
- **Opaque construction of indicators.** "a lack of clarity on how data is assembled and imbued with meaning … limited their own sensemaking." — [Brown 2020](https://doi.org/10.1080/13562517.2019.1698540)
- **No reference point; misleading relative comparison.** — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4)
- **Evidence that looks direct but is not.** Raw AI chat logs gave "a false sense of confidence." — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
- **Overload.** Teachers asked for one symbol per student with detail on demand "to avoid information overload." — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3). Tutors asked to "pick and choose what data I got." — [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725)
- **Deficit framing and machine judgements of character.** Strong discomfort with a computer labelling motivation; a wish for positive signals. — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
- **Distrust of predictions.** Tutors recalled cases where the prediction contradicted what they saw of a student ("I think your prediction on this case was wrong"). — [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725)
- **Wrong cadence.** Nightly refresh misaligned with teaching — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4); weekly refresh meant "by the time you know someone is not logging in almost two weeks have gone by." — [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725)
- **Threat to the teacher.** Displays "undermined their existing pedagogical strategies"; concern that the dashboard records the instructor's own planning. — [Brown 2020](https://doi.org/10.1080/13562517.2019.1698540). Directive systems threaten autonomy. — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3); [van Leeuwen & Rummel 2022](https://doi.org/10.1007/s42010-022-00156-9)
- **Evaluation by reaction.** 33 of 50 teacher-dashboard studies evaluated reactions; "user perceptions and experiences reported through interviews and surveys might not be accurate and adequate measures to evaluate actual impact." — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6)
- **Confounded success stories.** Comparing users with non-users measures engagement, not the dashboard; having access is not the same as using it. — [Kaliisa et al. 2024](https://arxiv.org/abs/2312.15042)
- **Privacy rarely designed for.** 1 of 50 studies. — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6)

### Inferences
- "Goes unused after the first weeks" is supported in direction (use fell within a presentation and from year to year at the Open University; only about a third of teachers used the tool at all) but I found no published week-by-week retention curve for a teacher dashboard.
- The failures that an event-log tool can address by construction are the opaque indicator (every summary number can be traced to listed events) and the missing reference point (deterministic checks). The ones it cannot address by design alone are the missing next action and the missing routine; in every study where use was sustained, the dashboard was tied to a scheduled teaching act (intervening with flagged students, a faculty strategy, feedback rounds in a lesson).

### Gaps
- No quantified rate of indicator misinterpretation by higher-education instructors.
- No longitudinal study of a teacher dashboard beyond the Open University case that reports use over several years.
- I did not find empirical work on deficit framing in teacher dashboards beyond the Lumilo design sessions.

---

## 5. What is known about dashboards used for summative judgement or grading rather than in-class orchestration?

### Takeaway
There is almost no evidence base. The teacher-dashboard literature is about monitoring, feedback and course design; the few findings on process evidence in grading show that it changes grades substantially and across the board, that counts of activity are poor proxies for contribution, and that students fear exactly this use.

### Cited Findings

- [R] In the review of 50 teacher-facing dashboards, "support assessment" appears as a stated purpose in one paper, against 31 for awareness/monitoring purposes and 38 for acting (feedback, personalised support, intervention, redesign). (As I read Table 1; the PDF table extracted imperfectly, so treat the "one paper" count as approximate.) — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6)
- [R][HE][dissertation, measured] Jelson (Virginia Tech, 2026), Study 3: 50 instructors graded six essays from the text alone and again after watching a replay of the writing process. Grades fell from a median of B to C+, with the largest drops for essays showing heavy delegation to AI, and "the effect was holistic across all rubric dimensions." Instructors who rated AI as more useful were significantly more likely to flag integrity concerns. (repository abstract; effect sizes not seen; not a peer-reviewed article) — [Jelson 2026](https://hdl.handle.net/10919/143603)
- [R][measured, not instructors] Shi et al. (CSCW 2023; 101 students and crowd workers): reviewing automatically logged "activity traces" led people to make "more and greater revisions" to their peer evaluations and increased the consistency and perceived accuracy of the evaluations. — [Shi et al. 2023](https://doi.org/10.1145/3579627)
- [R][search-level] Computing-education sources on grading individual contribution from version-control logs caution that "commit frequency alone does not necessarily indicate meaningful contribution", that logs miss non-code work, and that log-based and peer-rated contribution sometimes do not correlate (one replication found them complementary). — [TRACE 2025](https://arxiv.org/pdf/2510.03998); [ASEE paper](https://peer.asee.org/46576.pdf)
- [search-level, practitioner guidance] A university learning-analytics course states it is inappropriate to cite activity logs "as objective and accurate representations of behaviors" in integrity cases, and recommends not using activity data as a measure of whether outcomes are met. — [Indiana University module](https://iu.instructure.com/courses/2114162/modules/items/28125623)
- [search-level] Assessment researchers treat process indicators as needing their own validity argument: they "require validation of their intended interpretation and use", and "contextualizing information from log data is essential to reduce interpretive ambiguity." — [OECD, Innovating Assessments](https://www.oecd.org/en/publications/innovating-assessments-to-measure-and-support-complex-skills_e5f3e341-en/full-report/component-20.html); [Large-scale Assessments in Education 2021](https://link.springer.com/doi/10.1186/s40536-021-00113-5)
- [R][preprint, self-report] Students accept abstracted summaries of their AI sessions being shown to instructors but one warned that using them to flag plagiarism in a way that affects grades would reduce willingness to use the tool; students wanted "immature ideas or incorrect hypotheses" kept private. The authors did not measure a chilling effect. — [Ma et al. 2026](https://arxiv.org/abs/2603.22674)
- [R][preprint] Participants in the Editrail study described using process views for conversations, hints and quizzes; grading was not mentioned. — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
- [search-level, practitioner opinion] Writing instructors report objections to required document histories as surveillance, and warn that relying on version history to catch AI use will produce false accusations "particularly of people whose writing process may differ from the norm." — [EdSurge, Dec 2024](https://edsurge.com/news/2024-12-20-should-instructors-ask-students-to-show-document-histories-to-guard-against-ai-cheating); [Bowdoin teaching blog, 2025](https://courses.bowdoin.edu/baldwin-clt-teaching-times/teaching/more-on-ai-in-the-writing-classroom-fall-2025-experiment)

### Inferences
- The difference from orchestration is the cost of a wrong reading. In class, a misread flag costs a minute and is corrected by talking to the student (the colour-blind case). In grading there is no such correction unless one is built in — which argues for process evidence prompting a conversation or an oral check before it changes a mark.
- Jelson's "holistic" result looks like a halo effect: seeing the process moved scores on rubric dimensions the process says nothing about. Rubric items that are computed from the record, separately from the instructor's impression, are one protection; showing the process view after the product-based marks are entered would be another. Neither has been tested.
- Activity counts (commits, edits, events) are the weakest form of process evidence for judgement; the supported uses are as a corroborating source alongside something else.

### Gaps
- No peer-reviewed study of an instructor dashboard designed for summative grading of process, and none on inter-rater reliability of grades given from process records.
- No evidence on whether instructors given per-student process summaries grade faster, more consistently or more fairly across a class of 30–200.
- Jelson (2026) needs reading in full for effect sizes and for whether the grade drop is a correction or a bias.
- The git-contribution and validity citations are search-level; individual claims were not checked against full texts.

---

## 6. Are there studies of instructor dashboards over AI-tutor or AI-assistant usage logs (2023–2026), and what did instructors say they needed?

### Takeaway
Yes, but they are small, recent and mostly preprints: design studies with 6–12 instructors and one survey of 27. Instructors consistently say they cannot read raw chat logs at class scale and want a short summary — but will not trust a summary they cannot open, want to set the definitions of misuse themselves, and need the AI exchange shown in the context of what the student then did with it.

### Cited Findings

- [R][HE][preprint] **Editrail** (Zhang et al., Jan 2026). Survey of 27 lead programming instructors at 15 universities (208 contacted): they lacked a clear view of how students use AI and relied on indirect signals such as unusual code style; 15 named uncritical use of AI solutions as the most common inappropriate pattern; binary allow/ban policies were unenforceable. Evaluation: 12 participants (mostly teaching assistants and tutors), within-subject, against a baseline of final code plus raw chat logs: quiz accuracy 0.79 (SD 0.13) vs 0.31 (SD 0.14), p < .00001; time not different; self-rated understanding not significantly different, hence the "false sense of confidence" under the baseline. Participants disagreed about what counts as productive AI use. — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
- [R][HE][preprint] **Meta-reflective dashboard** (Ma et al., Mar 2026). Co-design with 4 instructors and 2 students; formative evaluation with 6 instructors and 8 students on data from one introductory programming class (22 students, 230 help-seeking sessions). Shows per-session summaries, prompt-type distribution and "detected risks"; raw chats hidden by default. Instructor ratings (1–5): understandable and useful 4.50, saves time 4.67, trustworthy 4.00, privacy acceptable 4.17. Requests: drill-down for at-risk cases, sortable class list, common topics and mistakes, trends over time; one proposed that "students choose how much should be shown to teachers." Students: comfortable with summaries (4.25), not with raw content. Perceptions only; no deployment. — [Ma et al. 2026](https://arxiv.org/abs/2603.22674)
- [R][HE][preprint] **Prompt Analytics Dashboard** (Kim et al., 2024). Six university English-writing teachers (average 17 years' experience) whose students wrote with ChatGPT inside a course platform; two 90-minute interviews each. Needs: to judge a prompt's educational value they had to see prompt, response *and* the resulting essay edits together; a short plain-language summary rather than charts; lower workload for plagiarism checks and homework review; control over how misuse is defined and flagged (scepticism about automated labels); criteria aligned with their own syllabus and assignment. No outcome measures; the paper's scenario of use is hypothetical. — [Kim et al. 2024](https://arxiv.org/abs/2405.19691); companion: [Kim et al. 2024b](https://arxiv.org/abs/2410.15025)
- [R][HE][peer reviewed] **CodeAid** (Kazemitabaar et al., CHI 2024): a 12-week deployment with about 700 students and 8,000 uses; the instructor had "an admin dashboard … to monitor anonymized students' usage" and received weekly usage reports in the first half of term, which led to mid-term changes to the assistant; 563 students (80%) consented to data use; eight educators were interviewed afterwards. The paper's design considerations concern the assistant, not the instructor view. — [Kazemitabaar et al. 2024](https://doi.org/10.1145/3613904.3642773)
- [R][HE][preprint] **ClassAid** (Zhang et al., Feb 2026): real-time instructor control of AI support in programming classes with class-level alerts; one classroom deployment (54 students, 1 instructor) and interviews with eight educators; no quantitative results in the abstract. — [Zhang et al. 2026b](https://arxiv.org/abs/2602.06734)
- [R] Review of 21 AI-powered dashboards: weak real-classroom deployment, limited causal evidence, explainability under-addressed. — [Cabral et al. 2025](https://doi.org/10.1007/s44217-025-00964-y)

### Inferences
- These studies replicate, for AI logs, three older findings: text summary preferred over charts (data storytelling), drill-down needed for trust (Lumilo), and teacher control over automated judgements (Lumilo, van Leeuwen & Rummel).
- The Editrail and Prompt Analytics results agree that the unit an instructor can interpret is not the AI exchange but the exchange *plus what the student did next*. A record that stores accept / reword / reject at the moment of decision already holds that pairing, which the chat-log tools had to reconstruct.
- Instructors disagree about what counts as good AI use, so any single "reliance" score will be contested; counts by kind of use, with the instructor deciding what they mean, fits what these participants asked for.
- All of these tools summarise with a language model and their authors flag that summaries and risk labels "may be incomplete or inaccurate." None compares a model-written summary with a rule-based one.

### Gaps
- No study of an instructor view over AI-usage records has been run across a full course with outcomes for teaching or grading; all evaluations are sessions of under two hours with 6–12 people.
- The sections of the CodeAid paper reporting the eight educator interviews were beyond what I could retrieve; their stated needs are not captured here.
- I found no independent evaluation of commercial classroom-AI teacher views (session monitoring, chat summaries, flagged-conversation alerts), and did not collect vendor claims; anything a vendor says about teacher time saved or insight gained should be treated as unverified.
- No study examines instructors reading records of *decisions about* AI output (accepted, reworded, rejected, alternatives dropped with reasons) as opposed to chat transcripts or edit histories.

---

## 7. Synthesis requested by the brief

### Takeaway
The evidence supports a small set of moves — point at specific students, say why in a sentence, show the events behind it, give an absolute reference, attach a next step, leave the judgement with the instructor — and does not support several things routinely said about dashboards, including that they improve outcomes, that teachers' confidence shows they understood, or that more indicators and richer charts help.

### Cited Findings

**Design implications that the evidence supports**

1. **Lead with exceptions when the instructor is short of time; keep the overview for when they are not.** Advising beat mirroring on detection, effort and confidence only under time pressure (d ≈ 1.0–1.9), and alerting cut workload in real classrooms (d = 1.1–1.6). — [van Leeuwen & Rummel 2022](https://doi.org/10.1007/s42010-022-00156-9); [Kasepalu et al. 2023](https://doi.org/10.1007/s11412-023-09414-z)
2. **Word the pointer as information for the instructor's judgement, not as an instruction or a verdict on the student.** Teachers rejected directive nudges and machine judgements of motivation, accepted prioritising information, and did not simply defer to advice. — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3); [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x)
3. **Put the specific evidence one step behind every summary and flag, in context.** Needed for diagnosis and for trust; a summary that cannot be opened is distrusted, and raw logs without structure mislead. — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3); [Ma et al. 2026](https://arxiv.org/abs/2603.22674); [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
4. **Say it in a sentence and highlight a few items; do not rely on the chart.** Teachers ground their readings in text narratives and highlighted points, and less data-literate teachers benefit most. — [Echeverria et al. 2018](https://doi.org/10.18608/jla.2018.53.6); [Pozdniakov et al. 2023](https://doi.org/10.1145/3576050.3576063); [Liu et al. 2024](https://doi.org/10.14742/ajet.8988); [Kim et al. 2024](https://arxiv.org/abs/2405.19691)
5. **Give an absolute reference point, and treat class-relative comparison as secondary.** Without a known "normal" instructors compare students with each other and then wait. — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4)
6. **Attach a next action to each signal, and tie the view to a recurring teaching act.** Outcome gains appeared where teachers "intervened with students flagged"; use persisted where a strategy and routine existed and decayed where they did not. — [Herodotou et al. 2019](https://doi.org/10.1111/bjet.12853); [Herodotou et al. 2020](https://doi.org/10.1016/j.iheduc.2020.100725); [Li, Jung & Wise 2021](https://doi.org/10.1145/3448139.3448172)
7. **Keep the per-student signal minimal, with detail on demand, and include what went well.** — [Holstein et al. 2019](https://doi.org/10.18608/jla.2019.62.3)
8. **Show how each number is made.** Opaque construction blocks sensemaking. — [Brown 2020](https://doi.org/10.1080/13562517.2019.1698540)
9. **Show the AI exchange together with what the student did with it.** — [Kim et al. 2024](https://arxiv.org/abs/2405.19691); [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
10. **Evaluate the view by instructor accuracy and action, not by satisfaction or confidence.** — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6); [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x); [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
11. **Expect process evidence to move grades broadly, and guard the step from record to mark.** — [Jelson 2026](https://hdl.handle.net/10919/143603)

**Claims that are commonly made but weakly supported**

1. *"Learning analytics dashboards improve student achievement."* 76.5% of measured effects negligible or small; no well-powered randomised study; larger effects confounded. — [Kaliisa et al. 2024](https://arxiv.org/abs/2312.15042)
2. *"Teacher dashboards improve teaching."* One experimental study of student outcomes among 50 reviewed; 9 of 50 measured teacher behaviour at all. The positive cases are real-time K-8 or correlational. — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6)
3. *"Giving teachers visibility is enough; insight leads to action."* — [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4); [Jørnø & Gynther 2018](https://doi.org/10.18608/jla.2018.53.13)
4. *"Teachers found it useful and felt confident, so it works."* Confidence is at ceiling regardless of accuracy. — [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x); [Kasepalu et al. 2023](https://doi.org/10.1007/s11412-023-09414-z)
5. *"Students whose teachers used the dashboard did better, so the dashboard caused it."* Usage is self-selected; access is not use. — [Kaliisa et al. 2024](https://arxiv.org/abs/2312.15042); [Herodotou et al. 2019](https://doi.org/10.1007/s11423-019-09685-0)
6. *"Alerts always beat overviews."* Not without time pressure, and alerting lowered the share of teachers who intervened in one classroom study. — [van Leeuwen et al. 2019](https://doi.org/10.1007/s11412-019-09299-x); [Kasepalu et al. 2023](https://doi.org/10.1007/s11412-023-09414-z)
7. *"Comparison with the class norm helps."* Disliked by some learners; hazardous as instructors' only yardstick. — [Jivet et al. 2018](https://doi.org/10.1145/3170358.3170421); [Wise & Jung 2019](https://doi.org/10.18608/jla.2019.62.4)
8. *"Letting instructors read the raw AI chat log gives them the truth."* — [Zhang et al. 2026](https://arxiv.org/abs/2601.20085)
9. *"Activity counts measure contribution or effort."* — [TRACE 2025](https://arxiv.org/pdf/2510.03998)
10. *"Co-design with teachers ensures adoption."* Teachers are usually consulted only at the start; evidence that involvement helps is from interviews. — [Kaliisa, Jivet & Prinsloo 2023](https://doi.org/10.1186/s41239-023-00394-6); [Kaliisa & Dolonen 2022](https://doi.org/10.1007/s10758-022-09598-7)
11. *"Experienced or tech-confident teachers will use it more."* Teacher characteristics did not predict use in two case studies. — [van Leeuwen et al. 2021](https://doi.org/10.18608/jla.2021.7325)

### Inferences
- The described instructor view (a rule-based sentence, question-worded flags, a ledger, a replay, deterministic checks) already matches items 2, 3, 4, 5, 7 and 8 of the supported list. What the literature would add is item 1 at class scale (who to open first, when time is short), item 6 (each flag carrying its follow-up, and the view tied to a fixed moment such as marking or an oral check), and item 10 (testing whether instructors reach the same reading of a record from the summary as from the ledger).
- Nothing in this literature tests the specific case: after-the-fact reading of 100–400 decision events per student, across 30–200 students, for a grade. Transfer from the real-time K-8 studies is by analogy.

### Gaps
- Sorting and ranking, small multiples, and the right number of flags per student are untested for teachers.
- Whether rule-based summary sentences are read more accurately than model-written ones is untested.
- Whether an exception-first roster causes instructors to under-read unflagged students is untested; Kasepalu et al. (2023) is the only hint.
