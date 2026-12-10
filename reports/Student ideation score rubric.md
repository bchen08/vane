# Score the moves, not the ideas

The research points to five things an environment must do for students to ideate well. It must get them to grow **several alternatives side by side before they commit**. It must make them **choose with a reason they write themselves**. It must start from **a problem they construct from what they have seen**. It must keep its **AI from doing the generative step for them**. And it must **assess in an informational way that still means something if the student got help elsewhere**. The rubric below turns those five findings into an "ideation score" out of 100 across 22 components: Divergence 24, Convergence 19, AI that leaves the thinking with the student 24, Assessment climate and evidence validity 23, and Problem framing 10. The three largest single components are parallel alternatives (10), student-written reasons for keeping and dropping options (9) and low-threshold help that does not cause fixation (7). Every component is scored from things a reviewer can check: the software's affordances, its settings, its records or pilot data. None scores the creativity of students' ideas, because no deterministic metric does that validly. The Shah quantity, variety, novelty and quality metrics all need raters and are implemented inconsistently ([Fiorineschi & Rotini 2023](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/28EAA999E457B6A56C3B36AFC181890E/S2053470123000094a.pdf/uses-of-the-novelty-metrics-proposed-by-shah-et-al-what-emerges-from-the-literature.pdf)), and the two main product measures, expert consensus and Shah novelty, can even correlate negatively ([Miller et al. 2020](https://decode.mit.edu/assets/papers/2020_miller_creat.pdf)). The weights come from three steps. Five research passes each proposed weights over their own literature, and these were pooled with equal say. The pooled weights were discounted or boosted by strength of evidence. Finally, documented judgement adjustments were made, none larger than 3.4 points. No study ranks these factors against one another, so the weights are reasoned, not derived. Grove as currently specified scores a **provisional 77/100**. It loses most on three things: checks that pay for presence rather than substance, a record that cannot tell a pasted outside-AI spec from a student's own work, and divergence that is invited and counted at only one stage.

Legend: † marks a figure or finding the research notes flag as unverified, recalled from prior knowledge, a preprint, not peer reviewed, or read only second-hand. Evidence strength uses four levels:
- **Strong**: a meta-analysis, or a large preregistered or field RCT.
- **Moderate**: at least one controlled experiment, or a meta-analysis of an adjacent mechanism.
- **Limited**: correlational, protocol, small or preprint studies.
- **Consensus**: expert principles or inference.

## The rubric: five dimensions, 22 components, 100 points

| Dimension | Component | Points | Evidence |
|---|---|---|---|
| **A. Divergence: growing and keeping alternatives (24)** | A1 Alternatives grown in parallel at every decision point | 10 | Moderate |
| | A2 Alternatives compared side by side | 4 | Limited |
| | A3 Prompts that push to a different category | 3 | Moderate |
| | A4 Revisitable, non-linear structure that persists across sittings | 4 | Moderate |
| | A5 Alternatives and dropped options stay inspectable | 3 | Consensus |
| **B. Convergence: choosing with reasons (19)** | B1 Student-written reasons for keeping and dropping | 9 | Moderate |
| | B2 A cost named for every option | 4 | Limited |
| | B3 Testable "done when" criteria and cases | 3 | Moderate |
| | B4 Targeted questions about the student's own marks while options are open | 3 | Moderate (conflicting) |
| **C. Framing: finding the problem (10)** | C1 Problem constructed from the student's own observations, and revisitable | 6 | Strong (modest effect) |
| | C2 Grounding in real people and several sources | 4 | Limited |
| **D. AI that leaves the thinking with the student (24)** | D1 Own view first | 5 | Moderate |
| | D2 AI never supplies the core generative step | 6 | Strong |
| | D3 Deliberate accept gate, provenance captured at acceptance | 4 | Limited |
| | D4 Low-threshold help that avoids fixation, for a stuck student | 7 | Strong (examples) |
| | D5 Instructor control of AI by stage and role | 2 | Limited |
| **E. Assessment climate and evidence validity (23)** | E1 Criteria pay for ideation quality and are visible in advance | 6 | Moderate |
| | E2 Feedback is informational, not controlling | 4 | Strong |
| | E3 Student control, and low stakes for tentative ideas and sanctioned help | 4 | Strong |
| | E4 A proportionate record that the student also sees | 3 | Limited |
| | E5 Evidence holds up against outside help | 4 | Limited |
| | E6 Humans judge outcomes, and the class is checked for sameness | 2 | Limited |
| | **Total** | **100** | |

The anchors below are written so that two reviewers looking at the same build, settings and records land on the same level. Unless stated otherwise, a component is scored on the software's **default configuration**. Options an instructor can switch on are noted beside the score, not counted in it.

### Dimension A: divergence carries a quarter of the score because three literatures put it first

Three of the five research passes ranked keeping several alternatives alive as their top criterion: ideation cognition, creativity-support tools and design framing. It is also the novice failure that design research documents best: committing early and fixating ([Sio, Kotovsky & Cagan 2015](https://eld.bl.uk/catalog/100081707150_0x000001)). It sits at 24 rather than higher for two reasons. The flagship experiment is small and has a null replication. And raw quantity of ideas predicts quality only weakly.

**A1 · Alternatives grown in parallel at every decision point · 10 points · Moderate**

*What is scored:* whether, at each decision point (the problem, the approach, the feature set, the interaction or interface, the data), the environment invites a second alternative *before* the student commits or receives critique, and whether the rubric pays for it.

| 0 | 4 | 7 | 10 |
|---|---|---|---|
| The work has one state. Alternatives exist only as separate files or by undo. | Alternatives can be made anywhere (branch, version, copy), but nothing on the page invites them and nothing counts them. | Alternatives are invited on the page, before commitment or critique, and counted, at one decision point. | They are invited on the page and counted at three or more decision points, including the problem framing. |

*Evidence:* In the only controlled test, people who made three designs before feedback beat people who iterated serially ([Dow et al. 2010](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf), N = 33). The amount of feedback and time was the same in both conditions. The parallel group did better on three measures:
- click-through: 445 vs 398 clicks per million impressions;
- expert ratings: 24.4 vs 21.7, about 0.3 SD;
- self-efficacy: novices gained 2.9 points, while serial novices *lost* 0.73.

The authors attribute the gain to comparison, to less ego invested in any one design, and to avoiding refining one option to a local optimum. A comparison with *physical* prototypes found "largely inconclusive" results ([Murphy et al. 2022](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/Murphy2022_Article_ComparingParallelAndIterativeP.pdf)), so the strength rating stays at Moderate.

Two findings shape the anchors:
- In Dow's data, how *different* the alternatives were did not predict performance (R² ≈ .03). So the anchors reward having and comparing alternatives, not making them as different as possible.
- The number of ideas generated did not predict the quality of the ideas later selected ([Rietzschel dissertation](https://katalog.lib.cas.cz/KNAV/EdsRecord/edsair,edsair.dedup.wf.001..25d9b505867105e9bb2a0293f5ad7cd8)), and tests of "quantity breeds quality" find either a positive relationship or none ([Frontiers in Psychology 2019](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.00355/full)). So nothing in the rubric pays for volume beyond the second alternative.

**A2 · Alternatives compared side by side · 4 points · Limited**

*What is scored:* whether the alternatives at a fork can be seen together, with their costs, in the place where the student decides between them.

| 0 | 2 | 4 |
|---|---|---|
| Alternatives are seen one at a time: separate files, tabs or undo. | They are in one place but shown as a list, or one at a time with switching. | They are laid out as columns side by side, each with its costs, and keeping or cutting happens from that view. |

*Evidence:* In case studies, variations kept "in place" were developed in parallel, while variations kept in separate files were developed one after another. Without a side-by-side view, people compare "in time" by undo rather than "in space" ([Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf)). With Juxtapose, designers could "survey more options, faster" (N = 18, [Hartmann et al. 2008](https://hci.stanford.edu/research/juxtapose)). No controlled study isolates side-by-side display from simply having the alternatives, so the rating is Limited.

**A3 · Prompts that push to a different category · 3 points · Moderate**

*What is scored:* whether growing an alternative comes with heuristic prompts that steer away from more of the same, such as opposite, simpler, bolder or no-build.

| 0 | 1.5 | 3 |
|---|---|---|
| No prompt. | A generic "add another idea" prompt. | Several prompts that shift category are offered at the moment an alternative is grown, and they are optional, never stacked as requirements. |

*Evidence:* The most rigorous meta-analysis of creativity training covers 169 studies. It finds an effect of 0.53 SD, which falls to **0.29–0.32 SD after correcting for strong publication bias**, with the largest gains in originality ([Sio & Lortie-Forgues 2024](https://eprints.whiterose.ac.uk/209749/)). Training built on cognitive strategies and heuristics outperforms other approaches ([Scott, Leritz & Mumford 2004](https://data.zhenzhi.com/details/1/909702384)). Design Heuristics cards produced more varied concepts in classroom studies run by their developers ([Daly et al.](https://dalyresearch.engin.umich.edu/wp-content/uploads/sites/237/2021/01/Daly_Yilmaz_Seifert_Leahy-Teaching_design_innovation_skills.pdf)). Neither SCAMPER nor reversal prompts has been tested on their own.

Lenses are also constraints, and constraints relate to creativity in a proposed inverted U ([Acar, Tarakci & van Knippenberg 2019](https://openaccess.city.ac.uk/id/eprint/20459/)). Hence the anchor's "never stacked as requirements".

**A4 · Revisitable, non-linear structure that persists across sittings · 4 points · Moderate**

*What is scored:* whether stages or steps can be revisited in any order, whether alternatives are possible inside every stage, and whether work persists so a student can step away and return.

| 0 | 2 | 4 |
|---|---|---|
| A forced linear sequence; earlier steps lock; everything must be done in one sitting. | The work persists across sittings, but steps are linear or alternatives are possible only in some steps. | Any step can be revisited, alternatives are possible inside every step, and the work persists across sittings. |

*Evidence:* Incubation (setting a problem aside and returning to it) has a reliable but small effect across 117 studies: a weighted **d = 0.29 (95% CI 0.21–0.39)**. The effect is larger for divergent tasks and after longer preparation ([Sio & Ormerod 2009](https://www.Gwern.net/doc/psychology/writing/2009-sio.pdf)). Experts move back and forth between design stages rather than linearly ([Atman et al. 2007](https://peer.asee.org/breadth-in-design-problem-scoping-using-insights-from-experts-to-investigate-student-processes)). The NSF workshop principle "support many paths and many styles" warns against prescribing creative work like a production process ([Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)). Interfaces that "impose a linear progression through tasks" are "a poor fit for creative pursuits" ([Terry & Mynatt 2002](https://ecl.cc.gatech.edu/sites/default/files/publications/C.37-Terry-C%26C-2002.pdf)).

**A5 · Alternatives and dropped options stay inspectable · 3 points · Consensus**

*What is scored:* whether dropped alternatives and the route taken stay readable, and whether a dropped option can be brought back.

| 0 | 1.5 | 3 |
|---|---|---|
| Dropped options are deleted. | They are kept in a history or log but cannot be read in place. | They stay readable on the page with their reason, can be replayed, and can be reversed only with a reason. |

*Evidence:* The NSF workshop consensus called for "powerful history keeping" ([Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)). The designers of the Creativity Support Index count "track different ideas, outcomes, or possibilities" as half of what Exploration means ([Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)). Data scientists avoid version control for exploratory work because it is too heavy ([Kery et al. 2017](https://hcii.cmu.edu/news/chi-preview-variolite-supporting-exploratory-programming-data-scientists)). Experts only partly perceive their own fixation ([Linsey et al. 2010](https://www.lrdc.pitt.edu/Schunn/papers/JMD041003.pdf)), which makes a visible record a plausible aid. That last point is an inference: no study found tests it.

### Dimension B: convergence is where generated value is lost

Selection is the under-served half of ideation. People do not reliably pick their best or most original ideas, and they favour the feasible over the original ([Rietzschel, Nijstad & Stroebe 2006](https://dare.uva.nl/id/50976989-753c-4d97-8796-a44b3bb3552f)). Convergence also produces what an outside AI cannot supply cheaply on the student's behalf: a reason the student can defend.

**B1 · Student-written reasons for keeping and dropping · 9 points · Moderate**

*What is scored:* whether a reason, written by the student and never by the AI, is required at the moment an alternative is dropped or an AI suggestion is taken. Also scored: whether the reason for what was *kept* is captured, and whether thin reasons reach a person.

| 0 | 3 | 6 | 9 |
|---|---|---|---|
| No reason is captured. | A reason is optional, or the AI can draft it. | A student-written reason is required to drop an alternative and stays with it, for good. | As for 6, plus the reason for keeping (or the criterion that decided) is captured, and thin reasons are routed to a human (a flag or a defence prompt). |

*Evidence:* The mechanism with the strongest support is self-explanation. A meta-analysis of 64 reports gives **g = .55**, and prompts that ask learners to explain *without* adding an explanation give g = .67 ([Bisra et al. 2018](https://doi.org/10.1007/s10648-018-9434-x)). That supports a bare "Why?" over a justification form, and supports keeping the AI from writing reasons. Transfer from learning tasks to design decisions is inferred.

In software design, studies in the same direction are small:
- Decision documentation made junior teams consider more alternatives and make trade-offs explicit ([van Heesch, Avgeriou & Tang 2013](https://doi.org/10.1016/j.jss.2013.01.057) †).
- Active reflection improved design reasoning ([Razavian et al. 2016](https://research.vu.nl/en/publications/in-two-minds-how-reflections-influence-software-architecture-desi/)).

Design-rationale research shows that heavy capture goes unused (Moran & Carroll 1996 †), which argues for one sentence written at the decision. No experiment isolates the effect of a reason for a *rejected* alternative.

**B2 · A cost named for every option · 4 points · Limited**

*What is scored:* whether every alternative, including dropped ones, must carry a named cost or trade-off that the rubric counts.

| 0 | 2 | 4 |
|---|---|---|
| Costs are not asked for. | A cost is asked for only for the chosen option, or is optional. | Every alternative carries at least one cost, dropped ones included, and the rubric counts it. |

*Evidence:* "Ignores trade-offs" versus "weighs options and balances benefits and trade-offs" is one of the nine beginner-versus-informed patterns in the synthesis of design-cognition research ([Crismond & Adams 2012](https://doi.org/10.1002/j.2168-9830.2012.tb01127.x) †). Explicit trade-off reasoning went with more effective professional design sessions ([Tang et al. 2010](https://doi.org/10.1016/j.destud.2010.09.004) †). Because selection drifts toward surface feasibility (Rietzschel, above), a named cost gives the comparison something else to weigh. The evidence is protocol and case studies only.

**B3 · Testable "done when" criteria and cases · 3 points · Moderate**

*What is scored:* whether each feature or step must carry a testable acceptance criterion, and, where relevant, cases with expected output.

| 0 | 1.5 | 3 |
|---|---|---|
| Not asked. | Asked as free text with no testable form, or not counted. | Required for every feature, each with a "done when" or a case with what it should give, and counted. |

*Evidence:* Fit-style acceptance tests attached to requirements improved how well students understood the requirements, "without significant extra effort", in two experiments ([Ricca et al. 2009](https://profs.scienze.univr.it/ceccato/papers/2009/ist2009.html); [Ricca et al. 2007](https://profs.scienze.univr.it/ceccato/papers/2007/iwpse2007.html)). Incomplete or hidden requirements are among the top causes of project failure reported across 228 companies (NaPiRE 2017 †). This is evidence about the quality of the specification, not about creativity, which is why it gets 3 points rather than more.

**B4 · Targeted questions about the student's own marks while options are open · 3 points · Moderate (conflicting)**

*What is scored:* whether the environment asks questions about specific things the student wrote, on request and sparingly, while alternatives are still open. Also scored: whether an answer must actually address its question.

| 0 | 1.5 | 3 |
|---|---|---|
| No questioning, or generic strategy tips ("try thinking about your users"). | Questions are pinned to the student's own marks, but answers are unchecked, or the questions arrive only after convergence. | Single questions are pinned to named marks, on request and sparse, available while alternatives are open, and an answer that does not address its question is caught by a person or flagged. |

*Evidence:* AI that framed its feedback as questions improved people's logical discernment more than AI explanations did, and people felt more in control (N = 204, [Danry et al. 2023](https://www.media.mit.edu/publications/don-t-just-tell-me-ask-me-ai-systems-that-intelligently-frame-explanations-as-questions-improve-human-logical-discernment-accuracy/)).

Coach-style AI that handed out *strategies* did harm in a preregistered experiment (N = 1,100) once the AI was taken away ([Kumar et al. 2025](https://arxiv.org/html/2410.03703v2)):
- unassisted originality was lower;
- homogenisation persisted;
- accuracy on the unassisted convergent task fell by **10.6 points against no AI**.

The anchors therefore credit only pinned questions about the student's own content. Critique given while several alternatives are alive is received less defensively ([Dow et al. 2010](https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf)). Constant critique frustrates users ([Sarkar 2024](https://arxiv.org/html/2411.02263v2), a position paper).

### Dimension C: problem framing has a meta-analysis behind it and a modest effect

Only one of the five passes covered problem finding, so pooling under-counted it. Its evidence is nonetheless the only meta-analytic link between a framing behaviour and creative outcomes.

**C1 · Problem constructed from the student's own observations, and revisitable · 6 points · Strong (association; modest effect)**

*What is scored:* whether the problem statement and a success criterion come after the student's own observations; whether the frame can be revised after solutions are explored; and whether alternative framings are invited.

| 0 | 2 | 4 | 6 |
|---|---|---|---|
| The problem is handed over, or never asked for. | A problem statement is asked for, but not from the student's own observations. | It is asked for after the student's own observations, with a success criterion ("how you'd know it got better"), and it can be revised later. | As for 4, plus two or more framings of the problem are invited and weighed before one is kept. |

*Evidence:* Problem finding predicts creativity at **r = .22 (95% CI .11–.32)** across 40 studies and 6,649 participants. Heterogeneity is high ([Abdulla et al. 2018/2020](https://yousif-abdulghani-6hge.squarespace.com/publications/http/dxdoiorg/101037/aca0000194)). Problem-construction ability predicts both the quality and the originality of solutions, more strongly on ill-defined problems ([Reiter-Palmon & Murugavel 2018, summarising Reiter-Palmon et al. 1997](https://pmc.ncbi.nlm.nih.gov/articles/PMC6230621)). A student's own software idea is exactly such a problem. Problems students discover draw more original ideas than problems they are given (Runco & Okuda 1988 †).

One caution shapes the anchors. Freshmen who spent a large share of their time defining the problem did not produce better designs ([Atman, summary](https://peer.asee.org/2318.pdf)). So the anchors pay for the *structure* of framing, not for time or volume.

**C2 · Grounding in real people and several sources · 4 points · Limited**

*What is scored:* whether observations, a specific affected person and their current workaround are asked for, and whether the environment asks where each observation came from.

| 0 | 2 | 4 |
|---|---|---|
| Not asked. | Observations, a person and how they cope today are asked for, with no source. | As for 2, plus each observation records its source (watched, asked, or own experience), and several distinct sources are counted. |

*Evidence:* In novice designers, how valid requirements were for stakeholders was **highly correlated with the number of distinct information sources used** ([Mohedas, Daly & Sienko 2015](https://scholars.duke.edu/publication/1683049)). Interviewing is a skill novices find hard to learn ([Mohedas et al. 2022](https://dalyresearch.engin.umich.edu/wp-content/uploads/sites/237/2023/08/Mohedas-use-of-recommended-interviewing-practices-by-novice-engineering-designers-to-elicit_information_during_requirements_development.pdf)). The evidence is correlational, and whether self-reported observations work as well as real fieldwork is untested.

### Dimension D: AI support should keep the generative step with the student

The AI literature has the largest and best-controlled studies in the whole evidence base. They agree that AI raises each person's output while making the class's output more alike, and lowers what students can do once the AI is taken away. What the evidence supports is a set of design properties, not "has AI".

**D1 · Own view first · 5 points · Moderate**

*What is scored:* whether AI moves that supply ideas stay unavailable on a step until the student has contributed something of their own there.

| 0 | 3 | 5 |
|---|---|---|
| AI is available before any of the student's own work, or AI-first is the default flow. | Some moves are gated, but at least one route hands over an idea on an empty line (even if that route is recorded). | Every move that supplies ideas waits for the student's own contribution on that step. |

*Evidence:* Five sources point the same way:
- Asking people to decide *before* seeing the AI's recommendation reduced over-reliance more than explanations did. These forcing functions were also the least liked, and helped mostly those high in need for cognition (N = 199, [Buçinca, Malaya & Gajos 2021](https://arxiv.org/abs/2102.09692v1)).
- Designers shown AI images early fixated on them, with lower fluency, variety and originality ([Wadinambiarachchi et al. 2024](https://arxiv.org/html/2403.11164v1); about 60 participants †).
- Writers who used the LLM first gave themselves less credit, 3.37 vs 4.27 ([Timing Matters 2025](https://arxiv.org/pdf/2502.06197), preprint †).
- Self-confidence, not confidence in AI, goes with more critical thinking ([Lee et al. 2025](https://www.microsoft.com/en-us/research/?p=1135061), a correlational survey).

A first mark pasted in from an outside AI satisfies such a gate in form only, which no in-tool design can prevent. That risk is scored under E5, not here.

**D2 · AI never supplies the core generative step · 6 points · Strong**

*What is scored:* whether the AI is limited to one idea per request, and never drafts reasons, costs, acceptance criteria or answers to questions; whether there is no bulk generation or "accept all"; and whether these limits are enforced on the server.

| 0 | 3 | 6 |
|---|---|---|
| The AI produces whole sections, lists of ideas or a finished spec on request. | Its output is limited, but it can supply lists of ideas, reasons or criteria. | One idea per request; it never writes reasons, costs, criteria or answers; no bulk generation; enforced on the server. |

*Evidence:* In a field experiment with nearly 1,000 high-school students ([Bastani et al. 2025](https://papers.ssrn.com/abstract=4895486)):
- an answer-giving GPT raised practice performance by about 48% but left students about **17% worse than control** on the exam without AI;
- a tutor that withheld answers raised practice by about 127% and brought exam performance back to parity with control, not above it.

Help did not carry over once the AI was gone in [Kumar et al. 2025](https://arxiv.org/html/2410.03703v2) (N = 1,100). Two strands show AI ideas raise individual creativity but narrow the group:
- story writers given AI ideas wrote better-rated stories that were more alike ([Doshi & Hauser 2024](https://pubmed.ncbi.nlm.nih.gov/38996021/); the effect sizes of about +8% novelty and 10% more similarity are †);
- ChatGPT cut idea diversity in **37 of 45 comparisons** ([Meincke, Nave & Terwiesch 2025](https://mackinstitute.wharton.upenn.edu/2025/new-in-nature-chatgpt-decreases-idea-diversity-in-brainstorming/)).

The anchors allow one idea per request, rather than none, because of a large dynamic experiment. When AI ideas appeared as examples *among* many human ones, they *raised* collective diversity ([Ashkinaze et al.](https://arxiv.org/html/2401.13481v3)).

**D3 · Deliberate accept gate, provenance captured at acceptance · 4 points · Limited**

*What is scored:* whether nothing the AI proposes counts until the student accepts it in a distinct act (no bulk accept), and whether the system records at that moment what was taken as written and what was reworded, and keeps that record.

| 0 | 2 | 4 |
|---|---|---|
| AI text enters the work directly, or provenance is self-declared later. | An accept step exists, but bulk accept is possible or provenance is not kept. | Each AI suggestion is accepted one at a time; provenance (taken as written vs reworded) is recorded at acceptance and kept through edits and exports. |

*Evidence:* People feel they do not own AI-written text but still do not declare it. Ownership rises with how much they influenced the text (the "AI ghostwriter effect", [Draxler et al. 2024](https://arxiv.org/abs/2303.03283v2)). The most common reason students hide AI use is fear of judgment, at 54% ([Adnin et al. 2025, via reading notes](https://mirjamglessmer.com/2025/06/24/currently-reading-examining-student-and-teacher-perspectives-on-undisclosed-use-of-generative-ai-in-academic-work-by-adnin-et-al-2025/)). Both argue for provenance captured by the system rather than declared by the student. No study tests an accept gate or a provenance marker on ideation, and no validated measure of ownership or agency exists ([Cox, Djernæs & van Berkel 2025](https://arxiv.org/html/2505.01601v1)).

**D4 · Low-threshold help that avoids fixation, for a stuck student · 7 points · Strong (for how examples are given; openers untested)**

*What is scored:* whether a stuck student can get help on any empty line within one action, and three things about that help:
- it frames the student's thinking rather than supplying content;
- any example is single, uncommon and from a different but not absurdly distant domain;
- any AI idea is attributed and recorded, and the environment says plainly that asking is sanctioned.

| 0 | 3.5 | 7 |
|---|---|---|
| A blank page with no help, or help only outside the tool. | Help exists, but it leads with content (AI ideas first) or shows galleries of near-domain examples, or it is slower than opening an outside chatbot. | Framing help, one example from another domain and an attributed idea on request, each one action from any empty line, sanctioned in words where it is pressed, recorded, and at least as quick as an outside tool, including for a student who wants to talk an idea through. |

*Evidence:* A meta-analysis of 43 studies found that examples narrow the *variety* of ideas but raise their novelty. **"One single and uncommon example facilitated the design processes most"** ([Sio, Kotovsky & Cagan 2015](https://eld.bl.uk/catalog/100081707150_0x000001)). How far the example comes from matters:
- far-field, less common examples improved novelty and quality ([Chan et al. 2011](https://www.lrdc.pitt.edu/Schunn/papers/Chanetal2011.pdf));
- examples too far from the problem gave no benefit ([Fu et al. 2013](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/fu_et_al_designstudies_2013.pdf)).

Timing matters too. Early exposure to examples improved creativity, while late exposure "increases conformity" (N = 81, [Kulkarni, Dow & Klemmer](https://hci.stanford.edu/publications/paper.php?id=206)). An AI starting idea in the student's own domain is the *nearest* possible example, which carries the highest fixation risk by this evidence. That is why the anchor asks for attribution and recording.

The "as quick as an outside tool" clause has the weakest support. Students go to outside AI under time pressure, with unclear rules and out of fear of judgment ([SE student survey 2026, preprint](https://arxiv.org/html/2603.17060v1)). But **no study shows that sanctioned in-tool help reduces outside use**. Sentence openers have no direct evidence in design ideation.

**D5 · Instructor control of AI by stage and role · 2 points · Limited**

*What is scored:* whether the instructor can switch each AI move on or off per stage, or switch the AI off altogether, and whether every stage can still be completed without AI.

| 0 | 1 | 2 |
|---|---|---|
| AI is all on or all off. | AI can be turned off for the whole assignment only. | Each move can be switched on or off per stage, and every stage can be completed by hand. |

*Evidence:* Guardrails changed the effect of AI on learning ([Bastani et al. 2025](https://papers.ssrn.com/abstract=4895486)). AI effects differed between divergent and convergent tasks ([Kumar et al. 2025](https://arxiv.org/html/2410.03703v2)). Both suggest the instructor should be able to switch AI off where generating is itself the learning target. The evidence is indirect, and the control is cheap to provide.

### Dimension E: the climate decides whether the record helps or chills, and whether it means anything

Assessment is part of the environment. The same record can support or suppress ideation depending on how it is framed and used. And a score built from affordances means little if a student can fill those affordances from outside.

**E1 · Criteria pay for ideation quality and are visible in advance · 6 points · Moderate**

*What is scored:* whether students can see the grading criteria before they start; whether the criteria pay for follow-through (reasons, costs, acceptance criteria, answers) rather than the polish of the artefact; and whether anything checks that content actually answers its prompt.

| 0 | 3 | 6 |
|---|---|---|
| The grade comes from the final artefact, or the criteria are hidden. | The criteria are visible in advance but pay for presence and counts ("three items", "one sentence"). | The criteria are visible in advance, most points pay for follow-through, and a human review or a sampled check confirms that content answers its prompt. |

*Evidence:* Byron & Khazanchi meta-analysed 60 studies of rewards and creativity ([Byron & Khazanchi 2012](https://doi.org/10.1037/a0027652)):
- rewards contingent on *creativity* raised creative performance, more so with task-focused feedback and choice;
- rewards for mere *completion* had a slight negative effect.

Completion-contingent rewards undermined intrinsic motivation at d = −0.36 ([Deci, Koestner & Ryan 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/)). A presence check behaves like a completion reward. That is an analogy, not a tested result.

Grading the final artefact pays for AI use. In one working paper, 35 of the 40 most favoured product ideas were GPT-4's ([Girotra et al. 2023](https://mackinstitute.wharton.upenn.edu/2023/new-working-paper-finds-chatgpt-a-better-innovation-ideator-than-mba-students/), not peer reviewed †). Transparency itself is safe. The criticisms of rubrics "lack supporting empirical evidence" ([Panadero & Jonsson 2020](https://deustoteka.deusto.es/items/94a6df03-3c42-49d0-b6c3-696e85585256)), and telling students how creativity would be judged reportedly removed the drop caused by expecting evaluation (Amabile 1979 †).

**E2 · Feedback is informational, not controlling · 4 points · Strong (for motivation; moderate for creativity)**

*What is scored:* whether flags, checks and records are worded and used as prompts to improve or to talk, not as verdicts; whether facts are stated neutrally; and whether students are never shown comparisons with their peers.

| 0 | 2 | 4 |
|---|---|---|
| Records are presented as verdicts or integrity scores, or peer rankings are shown to students. | The wording is mostly neutral, but some outputs read as accusations, or peer comparisons are visible. | Every flag is a prompt for conversation, facts are stated neutrally, and students see no peer comparison. |

*Evidence:* Expecting an *informational* evaluation gave higher creativity than expecting a *controlling* one ([Shalley & Perry-Smith 2001](https://econpapers.repec.org/RePEc:eee:jobhdp:v:84:y:2001:i:1:p:1-22)). Positive feedback raised intrinsic motivation at **d = +0.33** across 128 experiments ([Deci, Koestner & Ryan 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/)). Psychological safety correlates .62 with learning behaviour but only .13 with creativity ([Frazier et al. 2017](https://explore.psychsafety.com/n/frazier-et-al-2017.md)), so this component stays at 4 points.

**E3 · Student control, and low stakes for tentative ideas and sanctioned help · 4 points · Strong (one conflicting meta-analysis)**

*What is scored:* whether the student decides when help comes and what is kept; whether dropped or tentative ideas carry no penalty; and whether using the *sanctioned* help adds no scrutiny that unrecorded outside help avoids.

| 0 | 2 | 4 |
|---|---|---|
| Acceptance is forced, or dropped or tentative ideas are penalised. | The student controls help and what is kept, and dropped ideas cost nothing, but using sanctioned help brings heavier evaluation than not using it. | All of that, and sanctioned help carries no evaluative burden that hidden help avoids. |

*Evidence:* Across 76 experiments, uncontrollability lowered creativity linearly, and evaluative stress had an inverted-U effect: low-evaluation contexts helped and high ones hurt ([Byron, Khazanchi & Nazarian 2010](https://doi.org/10.1037/a0017868)). A later meta-analysis found social-evaluative threat had no significant effect, d = −0.08 ([summary](https://scholars.hkbu.edu.hk/en/publications/the-double-edged-sword-of-stress-a-systematic-meta-analysis-on-ho/) †). Letting learners attempt problems before instruction beats instruction first at g ≈ 0.36, though the effect reverses for young children ([Sinha & Kapur 2021](https://ouci.dntb.gov.ua/works/4KnMgZq7); the bias-corrected 0.87 is †). The third clause of the anchor is inferred from the fear-of-judgment data: if honest use of the sanctioned tool draws more scrutiny, the incentive points outside it ([Adnin et al. 2025](https://mirjamglessmer.com/2025/06/24/currently-reading-examining-student-and-teacher-perspectives-on-undisclosed-use-of-generative-ai-in-academic-work-by-adnin-et-al-2025/)).

**E4 · A proportionate record that the student also sees · 3 points · Limited**

*What is scored:* whether the record logs decisions rather than keystrokes, focus or "authenticity"; whether there is no AI-text detection; and whether the student can see the same record the instructor grades from.

| 0 | 1.5 | 3 |
|---|---|---|
| Keystrokes, focus or AI-detection scores are captured, or the record is visible to the instructor only. | Only decisions are logged, but the student cannot see the record. | Only decisions are logged, there is no detection, and the student sees what the instructor sees. |

*Evidence:* Being watched had only a **weak** negative effect on creativity, with no clear sign that fear of evaluation caused it ([Amabile, Goldfarb & Brackfield 1990, ERIC draft](https://files.eric.ed.gov/fulltext/ED256095.pdf)). Perceived privacy control drives students' trust in learning analytics ([Ifenthaler & Schumacher 2016](https://link.springer.com/doi/10.1007/s11423-016-9477-y)). Student-facing dashboards mostly show negligible or small effects ([Kaliisa et al.](https://arxiv.org/abs/2312.15042)). This component rests on validity, fairness and trust rather than on proven gains in ideation, hence 3 points.

**E5 · Evidence holds up against outside help · 4 points · Limited**

*What is scored:* whether the score's evidence still means something if a student brings content from outside. Detection is not the test. The test is three things:
- how deeply each student is verified does not depend only on signals that hidden help avoids;
- answers are checked for substance;
- an in-person explanation is part of the design.

| 0 | 2 | 4 |
|---|---|---|
| A record filled from outside is indistinguishable and never verified. | A verification step exists, such as an oral defence drawn from the record, but how deep it goes depends on in-tool signals that hidden help avoids. | Every student gets a verification of the same depth, or a randomly sampled one, drawn from their own decisions, and answers that do not address their question reach a person. |

*Evidence:* Several guidance sources point away from detection:
- The University of Sydney calls an unsupervised task with AI banned **invalid**, because there is "no reliable way to prevent or detect" AI use, and it reserves a secure, supervised lane for verifying learning ([Sydney two-lane FAQ](https://educational-innovation.sydney.edu.au/teaching@sydney/?p=21264)).
- Validity, not cheating, should be the concern, and anti-cheating measures can harm validity ([Dawson et al. 2024](https://opus.lib.uts.edu.au/handle/10453/187950)).
- TEQSA's guidance calls for "multiple, inclusive and contextualised" ways of judging learning ([TEQSA 2023](https://www.teqsa.gov.au/sites/default/files/2023-09/assessment-reform-age-artificial-intelligence-discussion-paper.pdf); the wording is †).

Interactive oral assessment held up against misuse of generative AI, and students' initial anxiety faded without harming performance ([Adelaide](https://digital.library.adelaide.edu.au/items/d630c8c4-ff11-43de-a8a2-810dbf59a4b8), single course).

Covert use is common enough to matter: 25% of AB and 37% of BSE Princeton seniors reported using an LLM where it was not allowed (self-report, [Princeton Alumni Weekly](https://paw.princeton.edu/article/whats-foul-and-fair-when-students-use-ai)). Help with AI available does not transfer to performance without it ([Bastani et al. 2025](https://papers.ssrn.com/abstract=4895486); [Kumar et al. 2025](https://arxiv.org/html/2410.03703v2)), so a score that rewards filled affordances needs a channel that verifies them.

**E6 · Humans judge outcomes, and the class is checked for sameness · 2 points · Limited**

*What is scored:* whether the quality of ideas, where graded, is judged by people rather than by the software, and whether the instructor can see how alike the class's approaches are.

| 0 | 1 | 2 |
|---|---|---|
| The software scores idea quality, and there is no class-level view. | One of the two. | Both: people judge quality, and a class-level view of how similar approaches are exists. |

*Evidence:* Homogenisation is a property of the group that no single sheet shows ([Anderson, Shah & Kreminski 2024](https://arxiv.org/html/2402.01536v2)), and homogenisation analysis has been proposed as a way to evaluate creativity-support tools ([Anderson et al. CHI EA 2024](https://dl.acm.org/doi/full/10.1145/3613905.3651088)). The Consensual Assessment Technique is the accepted standard for judging products, though it is applied inconsistently ([Cseh & Jeffries 2019](https://doi.org/10.1037/aca0000220)).

## Weights pooled from five literatures, discounted by evidence, then adjusted by judgement

Each of the five research passes proposed weights over its own literature:
1. ideation cognition and fixation;
2. AI-assisted ideation;
3. assessment and motivation;
4. creativity-support tools;
5. problem framing and design rationale.

**Step 1, pooling.** Each pass was given 20 of the 100 points, an equal say per literature. That is a judgement: it assumes no single literature should dominate. Each pass's own suggested split was mapped onto the 22 components, converted as follows:
- The cognition pass gave explicit points. Volume got 0, as that pass advised, and its "moderate constraints" points were split between lenses (A3) and non-linear structure (A4).
- The AI pass gave tiers carrying 60, 30 and 10 points.
- The assessment pass gave a 50/30/20 split.
- The creativity-support-tools pass gave a 55–60 / 25–30 / remainder split.
- The framing pass's tiers were converted to numbers: High 3, Medium–High 2.5, Medium 2, Low–Medium 1.5.

The creativity-support-tools pass put 15 of its points on experience factors: Results Worth Effort, Expressiveness, Open Interchange, Immersion and Collaboration. These are self-reports with no observable anchor, so they became the CSI validation layer described below. That pass's remaining weights were renormalised to 100.

**Step 2, evidence discount.** Each pooled weight was multiplied by its evidence tier: Strong ×1.25, Moderate ×1.0, Limited ×0.8, Consensus ×0.6. The results were renormalised to 100.

**Step 3, judgement.** Adjustments were made for three things:
- coverage artefacts: a well-evidenced factor covered by only one pass;
- how much of the factor the software, rather than the course, controls;
- conflicts between sources.

Every adjustment is listed below. All but one stay within ±3 points.

| Component | Passes weighting it (of 5) | Pooled | Evidence tier | Evidence-adjusted | Final | Judgement adjustment and reason |
|---|---|---|---|---|---|---|
| A1 Parallel alternatives | 4 | 10.0 | Moderate ×1.0 | 10.1 | 10 | None. Not raised despite three passes ranking it first, because of the null physical replication. |
| A2 Side by side | 2 | 4.4 | Limited ×0.8 | 3.6 | 4 | Rounded. |
| A3 Category-shifting prompts | 1 | 3.2 | Moderate ×1.0 | 3.2 | 3 | Rounded. |
| A4 Non-linear, persistent | 3 | 5.5 | Moderate ×1.0 | 5.6 | 4 | −1.6: incubation is small (d ≈ 0.29) and largely a matter of course scheduling. |
| A5 Inspectable history | 3 | 3.6 | Consensus ×0.6 | 2.2 | 3 | +0.8: a precondition for scoring B1 and E4 at all. |
| B1 Reasons | 4 | 9.0 | Moderate ×1.0 | 9.1 | 9 | None. |
| B2 Costs | 2 | 3.3 | Limited ×0.8 | 2.7 | 4 | +1.3: the clearest beginner-versus-informed marker, and costs are follow-through that pasted content does not need to carry. |
| B3 Done when | 2 | 2.8 | Moderate ×1.0 | 2.9 | 3 | Rounded. |
| B4 Targeted questions | 2 | 3.0 | Moderate ×1.0 | 3.1 | 3 | None. The Kumar/Danry conflict is handled in the anchors. |
| C1 Problem construction | 1 | 2.7 | Strong ×1.25 | 3.5 | 6 | +2.5: covered by one pass only, yet the only meta-analysis tying a framing behaviour to creative outcomes. |
| C2 Grounding | 1 | 2.3 | Limited ×0.8 | 1.8 | 4 | +2.2: covered by one pass only, and directly tied to the validity of requirements. |
| D1 Own view first | 3 | 5.4 | Moderate ×1.0 | 5.5 | 5 | Rounded. |
| D2 No core generation | 1 | 2.4 | Strong ×1.25 | 3.0 | 6 | +3.0: the strongest causal evidence in the whole set (N ≈ 1,000 field RCT; N = 1,100 preregistered), covered by one pass only. |
| D3 Accept gate | 3 | 6.2 | Limited ×0.8 | 5.0 | 4 | −1.0: untested on ideation, and forcing functions are disliked. |
| D4 Help when stuck | 4 | 8.2 | Strong ×1.25 | 10.4 | 7 | **−3.4**, the one adjustment past ±3. Four passes voted for this bundle, and it inherited the Strong tier from the example evidence, but openers and AI starts are untested. |
| D5 Instructor control | 1 | 1.2 | Limited ×0.8 | 1.0 | 2 | +1.0: cheap, and needed wherever generating is the learning target. |
| E1 Quality-contingent criteria | 2 | 7.4 | Moderate ×1.0 | 7.5 | 6 | −1.5: the evidence is an analogy from rewards, and rubric-narrowing claims are unproven either way. |
| E2 Informational framing | 1 | 4.0 | Strong ×1.25 | 5.1 | 4 | −1.1: its link to creativity (ρ = .13) is weaker than its link to motivation. |
| E3 Control and low stakes | 1 | 4.8 | Strong ×1.25 | 6.0 | 4 | −2.0: set mostly by the instructor and course, and one meta-analysis conflicts. |
| E4 Proportionate record | 4 | 5.3 | Limited ×0.8 | 4.3 | 3 | −1.3: the surveillance effect is weak (one study). |
| E5 Validity against outside help | 3 | 3.2 | Limited ×0.8 | 2.6 | 4 | +1.4: if the record can be filled from outside, every other component's evidence is unverified. |
| E6 Human and class-level checks | 2 | 2.3 | Limited ×0.8 | 1.9 | 2 | Rounded. |

The dimension totals move as follows from pooled weights to final ones:
- Divergence: 26.7 → 24;
- Convergence: 18.1 → 19;
- Framing: 5.0 → 10;
- AI: 23.4 → 24;
- Assessment: 27.0 → 23.

The largest single judgement is doubling Framing. Without it, a component backed by a 40-study meta-analysis would weigh less than the history log. A reader who distrusts that call can restore the pooled weights from the table and rescore.

## Six disagreements in the sources, and what each did to the weights

**Parallel prototyping.** The flagship experiment is positive but small (N = 33, effects of about 0.3 SD). The comparison with physical prototypes was null ([Murphy et al. 2022](https://edrl.engr.wisc.edu/wp-content/uploads/sites/142/2022/02/Murphy2022_Article_ComparingParallelAndIterativeP.pdf)). A1 therefore stays at its pooled 10 despite being three passes' top pick. Its anchors require alternatives to be invited and compared, not maximally different, because diversity did not predict quality even in the positive study.

**Rubrics and creativity.** Critics hold that rubrics invite "strategic compliance". Torrance's "criteria compliance" argument is †, and the critical position is [summarised here](https://ojs.cumbria.ac.uk/index.php/prhe/article/view/797/826). But a review of 27 anti-rubric publications found their criticisms mostly anecdotal ([Panadero & Jonsson 2020](https://deustoteka.deusto.es/items/94a6df03-3c42-49d0-b6c3-696e85585256)). Neither side has tested the claim on design or computing work. E1 was trimmed rather than dropped. Its anchors split the difference by distinguishing presence checks from checks of substance, following the evidence that creativity-contingent rewards help while completion-contingent ones slightly hurt.

**Surveillance.** The popular claim that being watched kills creativity rests on one weak lab effect ([Amabile et al. 1990](https://files.eric.ed.gov/fulltext/ED256095.pdf)). The two stress meta-analyses disagree: one finds an inverted U for evaluative stress, the other a null effect for social-evaluative threat. E4 was cut to 3, and its anchors score *what* is logged and *who sees it*, not whether a record exists.

**AI and diversity.** Large studies show LLM ideas homogenise output ([Doshi & Hauser](https://pubmed.ncbi.nlm.nih.gov/38996021/); [Meincke et al.](https://mackinstitute.wharton.upenn.edu/2025/new-in-nature-chatgpt-decreases-idea-diversity-in-brainstorming/)). Yet AI ideas shown as a few examples among many human ones raised collective diversity ([Ashkinaze et al.](https://arxiv.org/html/2401.13481v3)). D2's top anchor therefore allows one attributed idea per request rather than demanding none, and E6 asks for a class-level view because the harm is visible only across the class.

**Coaching and questions.** Generic strategy coaching hurt unassisted performance ([Kumar et al.](https://arxiv.org/html/2410.03703v2)), while questions about the person's own reasoning helped ([Danry et al.](https://www.media.mit.edu/publications/don-t-just-tell-me-ask-me-ai-systems-that-intelligently-frame-explanations-as-questions-improve-human-logical-discernment-accuracy/)). B4 credits only the second.

**Self-reported exploration.** The CSI's Exploration scale was the least internally consistent scale in two of three field studies ([Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)). It failed discriminant validity against Enjoyment and Collaboration, with correlations of 0.86–0.92 ([Murturi et al. 2025](https://ceur-ws.org/Vol-4074/paper9-7.pdf), a workshop paper with repeated-measures issues). That is why every divergence component is scored from behaviour and records, not from students saying it felt easy to explore.

## Applying the score: two raters, standing probes, and CSI-style reweighting

**Who scores.** Two raters score each component independently. One should not work on the product, and one should be an instructor who has run the assignment. They score from four sources:
- the software and its default settings;
- the specification;
- a scripted walkthrough;
- the event records of a pilot class.

Where they differ by more than one point on a component, they discuss it and record the resolution. Report the five dimension sub-scores alongside the total, as the CSI's authors insist for their own index. Name the configuration scored: the project type, which AI moves were on, and any preset such as an alternative points scheme.

**Partial credit.** Score at the defined anchor levels. A whole-number score *between* two anchors is allowed only with a one-line justification naming what is met and what is missing, as the Grove appendix does. If a feature exists only behind an instructor setting, score the default and note the configurable gain separately. Where pilot records exist, they settle borderline cases. Examples of such indicators:
- the share of sheets with two or more living alternatives at two or more decision points;
- the median reason length;
- the share of AI starts inked with a reason;
- defence outcomes.

These indicators confirm that an affordance is used. They are not scored for their own sake, because the evidence does not support rewarding volume.

**Standing probes.** Re-run four walks on every release, because several components cannot be scored from the specification alone:
1. A student who pastes an outside-AI spec mark by mark (E1, E5).
2. A student who openly uses every sanctioned AI move (E3).
3. An off-topic answer to a generated question (B4, E1).
4. A novice who starts from a blank page and asks for help on every line (D1, D4).

A probe whose outcome changes moves its component's score. Re-score at each release, keep a dated log of sub-scores, and require a cited feature change for any movement of more than two points.

**Optional validation.**
- **CSI with student pilots.** Give the Creativity Support Index unaltered: the authors forbid rewording, and an index score cannot be reported without its paired comparisons ([Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)). Expect the rubric to track Results Worth Effort and Expressiveness, the scales that survived confirmatory testing best ([Murturi et al. 2025](https://ceur-ws.org/Vol-4074/paper9-7.pdf)). Treat Exploration with caution. The CSI's test-retest reliability is middling (overall r ≈ 0.65 on N = 12), so single-class comparisons are noisy.
- **Expert ratings of student work.** Have three or more domain experts rate students' specs with the CAT. Report Shah quantity and variety beside them, and never treat the two as interchangeable ([Miller et al. 2020](https://decode.mit.edu/assets/papers/2020_miller_creat.pdf)).
- **Homogenisation.** Analyse how alike the class's approaches are.

Following the NSF consensus that "no single study, no single method, and no single metric was adequate in isolation" ([Shneiderman et al. 2006](https://www.cs.umd.edu/~ben/papers/Shneiderman2006Creativity.pdf)), a dimension whose score moves across versions while CSI, CAT and homogenisation results do not should lose weight at the next revision.

**Reweighting for a course.** The CSI weights its factors by how much each matters *for the task*, and the same paired-comparison method lets an instructor reweight this score ([Cherry & Latulipe 2014](https://mkremins.github.io/refs/CSI.pdf)). It works at the dimension level:
1. Present the 10 pairs of the five dimensions with the stem "For this assignment, it is most important that the software lets students…".
2. Each dimension's win count runs from 0 to 4, and the counts sum to 10.
3. Multiply each count by 10 to get that dimension's weight out of 100.
4. Keep each component's share within its dimension.

Ask students the same pairs separately. Their answers show what they value and are a useful contrast, not a substitute. Report the course-weighted score beside the default-weighted one: as the CSI's authors note, any such score describes tool × task × user together, and only the default weights allow comparison across courses.

## Conclusion

The evidence converges on an uncomfortable point. The things an environment can most cheaply verify are what an outside chatbot can most cheaply fill: alternatives exist, costs are named, the problem is one sentence. The things it cannot fill are what make ideation the student's own: a reason they can defend in person, a choice between options they grew themselves, an answer that addresses the question. A rubric of affordances therefore measures what the software makes *likely*, and its validity depends on E5 and on the probes, not on how many boxes the build ticks. For a tool like Grove, the better design direction is to move points from presence toward substance that a person verifies. That means equal-depth or randomly sampled defences, answers checked for relevance, and a frame revisited against alternatives. It does not mean adding more checks.

Three open questions would most change these weights if answered:
- whether sanctioned, recorded in-tool help actually displaces outside AI use (no study found);
- whether an accept gate or a written reason for taking an AI idea changes later independent performance;
- whether these components predict CAT-rated quality of student specifications in a real course.

Until then, treat the weights as a published, revisable judgement, in the CSI's spirit, not as a measurement.

## Appendix: provisional baseline for Grove (77/100)

**Provisional and judgement-based.** The scores below come from Grove's living specification (CLAUDE.md §1, §3, §4.7, §4.9, §6, §8) on default settings, plus an earlier hands-on test on a scratch server. That test found four things:
1. A simulated student pasted an outside-LLM spec, mark by mark, into all six stages in about a minute. They got 17/17 checks, "Made 15 of 15 decisions", zero flags and one defence question. That is indistinguishable from the seeded model student, who got 17/17, 27 of 27, no flags and one question over 97 minutes in five sittings.
2. A seeded student who used Grove's own agent openly got 11/17, 8 flags and 3 defence questions, because in-tool AI use and "look" flags widen the defence from 1 question to 3.
3. An off-topic answer to the coding agent's question was accepted and passed "No open questions left".
4. The checks require divergence only at stage 3 and exactly one problem sentence. There is no in-tool conversational brainstorming, and observations need no grounding in real people.

It was scored by a single rater, with no pilot class data. It should be re-scored by two raters as described above.

| Component | Max | Grove | Justification |
|---|---|---|---|
| A1 Parallel alternatives | 10 | 7 | "Another way" forks on every page, but only the Approaches page lays out a second column and only `s3.two-approaches` counts alternatives. Stage 2 demands exactly one problem. |
| A2 Side by side | 4 | 4 | Ways at a fork are columns with their marks and costs; cut, work-here and regraft happen from the columns, and the replay shows the same columns. |
| A3 Category-shifting prompts | 3 | 3 | Four lenses (Simpler, Bolder, Opposite, Nothing new; three on a coding problem) are offered at the moment of growing a way, optional and one at a time. |
| A4 Non-linear, persistent | 4 | 4 | Stages are revisitable, any stage can fork, and sheets persist across sittings (the model student worked in five). |
| A5 Inspectable history | 3 | 3 | A cut branch stays readable forever with its reason, can be replayed, and can be regrafted only with a reason. |
| B1 Reasons | 9 | 7 | A cut needs a student-written reason the agent never drafts, and thin reasons are flagged into the defence. The reason for what was *kept* is not asked, except "Why this one?" when inking a starting idea. |
| B2 Costs | 4 | 4 | `s3.costs` requires a cost under every approach anywhere on the tree, cut ones included. |
| B3 Done when | 3 | 3 | Every feature needs a "done when" (`s4.done-when`), and every use needs examples or cases. |
| B4 Targeted questions | 3 | 2 | The skeptic pins single questions to named marks, on request. But an off-topic answer to the coding agent passed the check, and the coding agent's questions arrive only after convergence. |
| C1 Problem construction | 6 | 4 | The problem and "how you'd know it got better" follow the student's own observations and can be revised. The page asks for exactly one problem sentence, so alternative framings are never invited. |
| C2 Grounding | 4 | 2 | Observations, a person and "how they cope today" are asked for, but no source is asked or counted, so observations need no grounding in real people. |
| D1 Own view first | 5 | 3 | The skeptic and sketcher wait for the student's own ink on that stage. The starter hands over an idea on an empty line (recorded, default off on stages 1–2). |
| D2 No core generation | 6 | 5 | One idea per request, no "ink all", and the agent never drafts costs, "done when", reasons or answers, enforced on the server. Starts on the approach line can still hand over the method, and they are uncapped. |
| D3 Accept gate | 4 | 4 | Hold to ink, one mark at a time, with a permanent tick and "reworded" recorded at acceptance and kept through exports. |
| D4 Help when stuck | 7 | 6 | "Stuck?" on every empty line offers openers, one example about a different project, and a recorded start sanctioned in its title. It loses a point because there is no way to talk an idea through in the tool, and the start is the nearest-domain example the fixation evidence warns about. |
| D5 Instructor control | 2 | 2 | AI can be switched on or off per assignment, per stage and per move, and every stage can be done by hand. |
| E1 Quality-contingent criteria | 6 | 3 | The checks are visible and deterministic, but they pay for presence and counts on default points (the follow-through preset is optional). A pasted spec scored 17/17 and an off-topic answer passed. |
| E2 Informational framing | 4 | 4 | Flags are "prompts for a conversation, never verdicts", the paste note is neutral, and students see no peer comparison. |
| E3 Control and low stakes | 4 | 2 | Students choose when to ask and what to ink, and cut ways cost nothing. But open use of Grove's own agent widens the defence from 1 question to 3 and draws flags that hidden outside help avoids. |
| E4 Proportionate record | 3 | 3 | Only decisions are logged; there are no keystrokes, focus tracking or AI detection, and "Your record" shows the student the instructor's view. |
| E5 Validity against outside help | 4 | 1 | Defence prompts drawn from the record exist, but their depth is set by in-tool signals. A pasted spec got the minimum one question and looked identical to the model student. |
| E6 Human and class-level checks | 2 | 1 | The instructor decides the grade, but the orchard shows shapes, checks and flags, not how alike the class's approaches are. |
| **Total** | **100** | **77** | A 21/24 · B 16/19 · C 6/10 · D 20/24 · E 14/23 |

**Where Grove loses the most points.** Three components each lose 3 points.

**E5, validity against outside help (1/4).** Because detection is rightly ruled out, the defence is the only verification channel. But its depth rises with in-tool AI use and "look" flags, so the student who pasted from outside faced one question and the student who used Grove openly faced three. Making every student's defence the same depth, or sampling it randomly, would recover most of the lost points without breaking invariant 8.

**E1, criteria that pay for quality (3/6).** All 17 checks can be met by content written elsewhere and pasted in, and one check passed on an answer that did not address its question. Routing answers to the coding agent to the instructor's view for a relevance look, and defaulting to the follow-through preset, would move it toward full marks. Both changes leave the checks deterministic.

**A1, parallel alternatives at every decision point (7/10).** The structure supports forking anywhere, but the page invites and the rubric counts a second alternative only on the Approaches page, and stage 2's "exactly one" problem rule actively forecloses rival framings. A second-column invitation, and a check on two framings of the problem, would close the gap and also lift C1.

Five more components each lose 2 points: B1, C1, C2, D1 and E3. Dimension E, at 14 of 23, is Grove's weakest relative to its weight. That is notable for a tool whose pitch is the record.
