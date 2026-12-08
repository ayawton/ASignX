from zipfile import ZipFile,ZIP_DEFLATED
from lxml import etree as E
from copy import deepcopy
from pathlib import Path
import hashlib,json
base=Path('outputs/article-work/ieee-system-v2'); base.mkdir(parents=True,exist_ok=True); src=Path(r'C:\Users\Xyan\Downloads\Transactions-template-and-instructions-on-how-to-create-your-article-formatted.docx')
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; ns={'w':W}
def el(n,**a):
 x=E.Element('{'+W+'}'+n)
 for k,v in a.items(): x.set('{'+W+'}'+k,str(v))
 return x
z=ZipFile(src); parts={n:z.read(n) for n in z.namelist()}; root=E.fromstring(parts['word/document.xml']); body=root.find('w:body',ns); paras=body.findall('w:p',ns)
sect=deepcopy(body.find('w:sectPr',ns)); first=deepcopy(root.xpath('//w:pPr/w:sectPr',namespaces=ns)[0]); titlepr=deepcopy(paras[0].find('w:pPr',ns)); normalpr=deepcopy(paras[13].find('w:pPr',ns))
# Record the source geometry and package inventory before editing.
contract=f'''# IEEE article template contract\nReference: {src}\nSHA256: {hashlib.sha256(src.read_bytes()).hexdigest()}\nReference render: template-render/reference.pdf (7 pages)\nPage: Letter 12240 x 15840 twips; margins top/bottom 1008, left/right 936; header/footer 432.\nSections: full-width title and author block, continuous two-column body; each column 5040 twips, gap 288.\nTitle: retained Title style, 24 pt, centered. Body: source Normal properties, Times New Roman 10 pt; Abstract 9 pt bold. Main headings: source Heading1 centered small caps; subheadings: source Heading2 italic.\nSlots: replace all instructional body content, sample graphics, sample tables, references, biographies and footnote references with agreed article scaffolding. Reuse title, normal and heading roles. Add editable tables and figure text placeholders. No empirical claims without primary evidence.\nIntentional changes: remove title floating frame for Google Docs stability; clear sample manuscript header text while retaining page field; use explicit A/B subsection labels rather than inherited automatic numbering; mark all missing evidence. Remove unused sample footnote text. Preserve styles/theme/numbering/media/relationships and all unrelated package parts.\nRevised system scope: Figures 1-7 and Tables I-VI cover architecture, workflows, modules, and evaluation. Architecture starter text is based on docs/final/System-Architecture-Notes.md; details remain subject to release verification. References remain unfilled citation slots, not invented bibliography.\nRender fallback: packaged renderer could not locate LibreOffice; native Word PDF export used for visual QA.\n'''
(base/'artifact.md').write_text(contract,encoding='utf8'); (base/'package-inventory.json').write_text(json.dumps({n:{'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()} for n,b in parts.items()},indent=2))
for c in list(body): body.remove(c)
def p(text='',style=None,bold=False,size=None,center=False,keep=False):
 x=el('p'); pr=deepcopy(normalpr) if style is None and normalpr is not None else el('pPr')
 # Remove inherited template artifacts from cloned paragraph.
 for node in list(pr):
  if E.QName(node).localname in ['sectPr','framePr','numPr']: pr.remove(node)
 if style: pr.insert(0,el('pStyle',val=style))
 if center:
  for node in pr.findall('w:jc',ns): pr.remove(node)
  pr.append(el('jc',val='center'))
 if keep: pr.append(el('keepNext')); pr.append(el('keepLines'))
 x.append(pr); r=el('r'); rp=el('rPr'); rp.append(el('rFonts',ascii='Times New Roman',hAnsi='Times New Roman')); rp.append(el('color',val='000000'))
 if bold: rp.append(el('b'))
 if size: rp.append(el('sz',val=size*2))
 r.append(rp); t=el('t'); t.text=text; r.append(t); x.append(r); body.append(x); return x
def h(t): return p(t,'Heading1')
def sub(t):
 x=p(t,'Heading2'); np=el('numPr'); np.append(el('numId',val='0')); x.find('w:pPr',ns).append(np); return x
def fig(n,title,need):
 p('[FIGURE PLACEHOLDER — '+need+']',size=9,center=True,keep=True)
 p(f'Fig. {n}. {title}.',size=8)
def table(n,title,headers,rows):
 p('TABLE '+n,size=8,center=True,keep=True); p(title.upper(),size=8,center=True,keep=True)
 t=el('tbl'); pr=el('tblPr'); pr.append(el('tblW',w=5040,type='dxa')); borders=el('tblBorders')
 for side in ['top','left','bottom','right','insideH','insideV']: borders.append(el(side,val='single',sz=4,color='B7B7B7'))
 pr.append(borders); t.append(pr); grid=el('tblGrid'); widths=[5040//len(headers)]*len(headers)
 for v in widths: grid.append(el('gridCol',w=v))
 t.append(grid)
 for j,row in enumerate([headers]+rows):
  tr=el('tr'); trpr=el('trPr'); trpr.append(el('cantSplit'))
  if j==0: trpr.append(el('tblHeader'))
  tr.append(trpr)
  for val,width in zip(row,widths):
   tc=el('tc'); tcp=el('tcPr'); tcp.append(el('tcW',w=width,type='dxa')); tc.append(tcp)
   pp=el('p'); pppr=el('pPr'); pppr.append(el('spacing',before=40,after=40)); pppr.append(el('keepNext')); pp.append(pppr); rr=el('r'); rpr=el('rPr'); rpr.append(el('rFonts',ascii='Times New Roman',hAnsi='Times New Roman')); rpr.append(el('sz',val=16))
   if j==0:rpr.append(el('b'))
   rr.append(rpr); tt=el('t'); tt.text=val; rr.append(tt); pp.append(rr); tc.append(pp); tr.append(tc)
  t.append(tr)
 body.append(t); p('')
p('ASignX A Web-Based American Sign Language Learning and Real-Time Recognition System','Title')
p('Frenjoice Y. Case, Antonio B. Lentejas III, and Xian Reel B. Lines',size=11,center=True)
p('[AFFILIATIONS AND CONTACT DETAILS TO BE PROVIDED]',size=9,center=True)
x=p(''); x.find('w:pPr',ns).append(first)
p('Abstract—ASignX is a web-based system that brings together American Sign Language (ASL) learning activities and real-time sign recognition. This article presents the system requirements, architecture, principal modules, implementation, and evaluation. The platform connects a browser interface, application services, a private recognition service, and account and data storage services to support learning and live recognition workflows. [ADD VERIFIED DEVELOPMENT METHOD, EVALUATION PARTICIPANTS, INSTRUMENTS, AND PROCEDURES.] [INSERT VERIFIED FUNCTIONAL, USABILITY, AND PERFORMANCE RESULTS.] [COMPLETE THE CONCLUSION USING THE EVIDENCE.]','Abstract')
p('Index Terms—American Sign Language, computer-assisted learning, gesture recognition, software systems, web-based learning.','Abstract')
p('[DRAFTING NOTE: Replace bracketed prompts with verified evidence. The scope is the complete ASignX system. Recognition models are one subsystem; no evaluation results are supplied here.]',size=9)
h('I. INTRODUCTION')
sub('A. Background of the Study')
p('ASignX combines structured ASL learning with camera-based sign recognition in a web application. Its learning and live recognition workflows provide the context for examining how instructional content, learner progress, and recognition feedback can be integrated into one system. [ADD CITED EVIDENCE: Describe the educational setting, intended users, and learning needs.]')
sub('B. Problem Statement')
p('[TO WRITE: State the specific problems identified through needs assessment, interviews, observation, or literature. Explain the difficulty users encounter and how existing approaches address it. Avoid asserting educational benefits without evaluation.]')
sub('C. Objectives and Contributions')
p('This article documents the design and implementation of ASignX, explains its learning and recognition workflows, and establishes an evaluation framework for functionality, usability, and system performance. [VERIFY: Align these objectives with the approved study and retain only implemented and evaluated contributions.]')
sub('D. Scope and Delimitations')
p('[DEFINE: Target learners, supported sign vocabulary, user roles, browser/device requirements, and modules included in the study. Distinguish isolated sign recognition from continuous ASL translation. State which features and deployments were actually evaluated.]')
h('II. RELATED WORK')
sub('A. Web-Based ASL Learning Systems')
p('[REVIEW: Compare verified learning platforms by instructional structure, practice activities, accessibility, feedback, and progress tracking. Cite sources in IEEE numerical order.]')
sub('B. Recognition-Assisted Learning')
p('[REVIEW: Explain how existing systems incorporate gesture recognition into practice and feedback. Discuss vocabulary and environmental constraints. Summarize machine learning work only to establish the recognition subsystem context.]')
sub('C. Gamification and Learner Engagement')
p('[REVIEW: Discuss relevant evidence on rewards, progression, and practice motivation. Distinguish engagement measures from demonstrated learning improvement.]')
sub('D. Synthesis and System Gap')
p('[SYNTHESIZE: Identify the supported gap that motivates ASignX and explain the proposed integration. Do not claim uniqueness without a documented comparison.]')
table('I','Comparison of related systems',['System / citation','Relevant features','Gap / limitation'],[['[Verified source]','[Learning / feedback]','[Evidence-based gap]'],['ASignX','[Evaluated features]','[Study scope]']])
h('III. DEVELOPMENT METHODOLOGY')
sub('A. Research and Development Approach')
p('[REQUIRED: Name the development or research approach actually followed. Describe phases, iteration dates, team responsibilities, and evidence produced. Do not assign an Agile, prototyping, or other methodology retrospectively without records.]')
sub('B. Requirements Gathering and Analysis')
p('[DOCUMENT: Stakeholders, participant selection, data-gathering procedures, identified needs, and how requirements were prioritized. Separate functional requirements from usability, performance, privacy, and access-control requirements.]')
table('II','System requirements and acceptance criteria',['Requirement','System behavior','Verification'],[['[Requirement ID]','[Expected behavior]','[Test / criterion]'],['[Quality requirement]','[Measurable target]','[Measurement method]']])
sub('C. Design and Implementation Process')
p('[DOCUMENT: Describe how requirements informed interface design, service boundaries, database design, implementation, and integration. Identify the evaluated system version and distinguish implemented modules from proposed extensions.]')
sub('D. Testing and Evaluation Procedures')
p('[REQUIRED: Specify functional scenarios, usability instrument and scoring rules, participant count and selection, test environment, performance measures, and analysis procedure. Document consent and applicable ethics procedures. Report software test outcomes separately from user evaluation and recognition-model experiments.]')
h('IV. SYSTEM DESIGN AND IMPLEMENTATION')
sub('A. Overall System Architecture')
p('The documented architecture separates the React/Vite browser application, Node.js/Express API, and private Python/FastAPI recognition service. Supabase provides identity, PostgreSQL data storage, and sign-video storage. The browser submits application requests through the API, while recognition requests are forwarded to the private service. [VERIFY: Confirm versions and deployment boundaries against the evaluated release.]')
fig(1,'ASignX system architecture','Insert the verified browser, API, recognition, identity, database, and storage components and their connections')
sub('B. User Roles and System Workflows')
p('The system includes public-facing pages, learner activities, and administrator content authoring. [VERIFY: Define each permitted role, guest-session behavior, access boundaries, and the actual account-to-learning workflow.]')
fig(2,'User roles and principal use cases','Insert learner, administrator, and guest use cases within the evaluated scope')
fig(3,'Learning and recognition workflow','Insert the verified navigation and feedback sequence from entry to recorded progress')
sub('C. Learning and Practice Module')
p('The documented learning services handle enrollments, lesson runs, exercise attempts, grading, and progress. Curated sign videos support instructional content. [ADD: Explain course organization, activity types, feedback, completion rules, and recovery from interrupted sessions using the evaluated build.]')
fig(4,'Learning interface and feedback','Insert actual course, lesson, and exercise screenshots; caption each view')
sub('D. Real-Time Recognition Module')
p('Camera frames pass through the application API to a private recognition service. The documented pipeline uses hand landmarks and static and sequence models, with confidence and temporal stabilization before returning predictions. [VERIFY: Explain how the evaluated ASignLive and lesson workflows use these outputs, including limits on vocabulary and unknown signs.]')
p('[SUPPORTING TECHNICAL DETAILS: Summarize the actual residual MLP and temporal CNN configurations, input features, training sources, and validation protocol only to the extent needed to explain system integration. Place detailed model experiments in a separate study or appendix if required.]')
fig(5,'Live recognition interface','Insert an actual consent-safe ASignLive screenshot and label the feedback and text output')
sub('E. Gamification and Progress Tracking')
p('The documented application services include hearts, experience-point awards, and learning progress. [VERIFY: Describe the user-facing rules for rewards, achievements, recovery, and progress displays. Confirm the implemented coverage before discussing badges or arcade recognition. Measure engagement before claiming an improvement.]')
fig(6,'Progress and gamification interface','Insert actual progress and rewards views from the evaluated version')
sub('F. Administration and Content Management')
p('Administrator workflows support course and sign authoring and sign-video management. [ADD: Describe the actual creation, editing, publication, and deletion workflows, validation rules, and permissions. Distinguish content management from learner-facing functions.]')
sub('G. Database and Access Control')
p('The documented data model records learning content, lesson runs, attempts, progress, and rewards. Account identity is checked on protected application requests before role and ownership rules are applied. [VERIFY: Explain the data relationships, persistence boundaries, and access controls relevant to the evaluated version without exposing credentials or private user records.]')
fig(7,'Core database relationships','Insert a readable summary ERD showing content, learning attempts, progress, and rewards')
table('III','Technology stack and subsystem responsibilities',['Layer','Technology','Responsibility'],[['Browser','React / Vite','Interface and camera flow'],['Application API','Node.js / Express','Application rules and integration'],['Recognition service','Python / FastAPI','Landmarks and inference'],['Identity / persistence','Supabase / PostgreSQL','Accounts, data, sign videos']])
h('V. RESULTS AND DISCUSSION')
sub('A. Implemented System Features')
p('[REPORT: Map each approved requirement to an implemented workflow and supporting screenshot or demonstration. Identify partial and unimplemented requirements explicitly. Feature presence alone is not evidence of usability or learning effectiveness.]')
sub('B. Functional Testing Results')
p('[INSERT ACTUAL TEST RESULTS: Identify the build, test scenarios, expected and observed behavior, pass/fail criteria, execution date, and unresolved defects. Include account, lesson, recognition, progress, rewards, and administration scenarios within scope.]')
table('IV','Functional testing results',['Scenario / requirement','Observed outcome','Status'],[['[Executed scenario]','[Evidence / defect ID]','[Pass / fail / not tested]']])
sub('C. Usability and User Evaluation')
p('[INSERT ACTUAL USER EVALUATION: Report participants, instrument, scale, response counts, scoring method, results, and qualitative feedback. Use a validated instrument only if it was actually administered. Do not invent satisfaction ratings, learning gains, or acceptance levels.]')
table('V','User evaluation results',['Measure','Result','Evidence'],[['[Instrument / criterion]','[Score / n / spread]','[Survey or task record]'],['[Observed issue]','[Count / severity]','[Observation record]']])
sub('D. System Performance and Recognition Integration')
p('[INSERT MEASUREMENTS: Report page/API response time, recognition round-trip latency, and stability under defined hardware, network, and workload conditions. Separate model inference time from end-to-end camera feedback. Include recognition accuracy only with the verified test protocol, vocabulary, and sample count.]')
table('VI','System performance results',['Measure / unit','Verified result','Test conditions'],[['API response time','[Pending]','[Device / network / n]'],['Recognition round trip','[Pending]','[Timing boundaries / n]'],['Recognition accuracy','[Pending]','[Vocabulary / split / n]']])
sub('E. Discussion and Limitations')
p('[DISCUSS: Relate findings to the objectives and related systems. Explain usability issues, recognition errors, deployment constraints, and unresolved defects. State limits on participant representativeness, sign vocabulary, unseen-signer generalization, accessibility evaluation, and learning-effectiveness claims. Avoid treating model accuracy as a measure of overall system quality.]')
h('VI. CONCLUSION')
p('[COMPLETE AFTER EVALUATION: Summarize the integrated system and the findings supported by functional, user, and performance evidence. State the main limitation. Prioritize future work based on observed needs, such as accessibility improvements, broader sign coverage, independent-user testing, or longitudinal learning evaluation.]')
h('ACKNOWLEDGMENT')
p('[ADD CONFIRMED ACKNOWLEDGMENTS: Contributors, institutional support, funding, and required disclosures. Obtain consent before naming individuals. Remove the section if not applicable.]')
h('REFERENCES')
p('[ADD VERIFIED REFERENCES: Use IEEE numbered entries in order of citation. Include learning-system studies, recognition-assisted learning, gamification evidence, the methods actually followed, and the evaluation instrument actually used. The following entry is an editable format prompt, not a real reference.]',size=9)
p('[1] [Authors], “[Verified title],” [Publication], vol. [ ], no. [ ], pp. [ ], [year], doi: [ ].',size=8)
body.append(sect)
parts['word/document.xml']=E.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True)
# Clear obsolete sample header prose, retaining the existing page-number field.
for name in list(parts):
 if name.startswith('word/header') and name.endswith('.xml'):
  tree=E.fromstring(parts[name])
  for node in tree.findall('.//w:t',ns):
   if 'REPLACE THIS LINE' in (node.text or ''): node.text=''
  parts[name]=E.tostring(tree,xml_declaration=True,encoding='UTF-8',standalone=True)
 if name=='word/footnotes.xml':
  tree=E.fromstring(parts[name])
  for foot in tree.findall('w:footnote',ns):
   if int(foot.get('{'+W+'}id','0'))>0:
    for c in list(foot):foot.remove(c)
    foot.append(el('p'))
  parts[name]=E.tostring(tree,xml_declaration=True,encoding='UTF-8',standalone=True)
out=Path('outputs/ASignX-IEEE-System-Article.docx')
with ZipFile(out,'w',ZIP_DEFLATED) as dest:
 for name,data in parts.items():dest.writestr(name,data)
print(out.resolve())

