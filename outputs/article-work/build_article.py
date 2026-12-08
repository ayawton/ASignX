from zipfile import ZipFile,ZIP_DEFLATED
from lxml import etree as E
from copy import deepcopy
from pathlib import Path
import hashlib,json
base=Path('outputs/article-work'); src=Path(r'C:\Users\Xyan\AppData\Local\Temp\codex-file-preview-zYwJaY\Transactions-template-and-instructions-on-how-to-create-your-article-formatted.docx')
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; ns={'w':W}
def el(n,**a):
 x=E.Element('{'+W+'}'+n)
 for k,v in a.items(): x.set('{'+W+'}'+k,str(v))
 return x
z=ZipFile(src); parts={n:z.read(n) for n in z.namelist()}; root=E.fromstring(parts['word/document.xml']); body=root.find('w:body',ns); paras=body.findall('w:p',ns)
sect=deepcopy(body.find('w:sectPr',ns)); first=deepcopy(root.xpath('//w:pPr/w:sectPr',namespaces=ns)[0]); titlepr=deepcopy(paras[0].find('w:pPr',ns)); normalpr=deepcopy(paras[13].find('w:pPr',ns))
# Record the source geometry and package inventory before editing.
contract=f'''# IEEE article template contract\nReference: {src}\nSHA256: {hashlib.sha256(src.read_bytes()).hexdigest()}\nReference render: template-render/reference.pdf (7 pages)\nPage: Letter 12240 x 15840 twips; margins top/bottom 1008, left/right 936; header/footer 432.\nSections: full-width title and author block, continuous two-column body; each column 5040 twips, gap 288.\nTitle: retained Title style, 24 pt, centered. Body: source Normal properties, Times New Roman 10 pt; Abstract 9 pt bold. Main headings: source Heading1 centered small caps; subheadings: source Heading2 italic.\nSlots: replace all instructional body content, sample graphics, sample tables, references, biographies and footnote references with agreed article scaffolding. Reuse title, normal and heading roles. Add editable tables and figure text placeholders. No empirical claims without primary evidence.\nIntentional changes: remove title floating frame for Google Docs stability; clear sample manuscript header text while retaining page field; use explicit A/B subsection labels rather than inherited automatic numbering; mark all missing evidence. Remove unused sample footnote text. Preserve styles/theme/numbering/media/relationships and all unrelated package parts.\nFigures 1-8 and Tables I-VIII follow agreed plan. References remain unfilled citation slots, not invented bibliography.\nRender fallback: packaged renderer could not locate LibreOffice; native Word PDF export used for visual QA.\n'''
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
 if keep: pr.append(el('keepNext'))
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
   pp=el('p'); pppr=el('pPr'); pppr.append(el('spacing',before=40,after=40)); pp.append(pppr); rr=el('r'); rpr=el('rPr'); rpr.append(el('rFonts',ascii='Times New Roman',hAnsi='Times New Roman')); rpr.append(el('sz',val=16))
   if j==0:rpr.append(el('b'))
   rr.append(rpr); tt=el('t'); tt.text=val; rr.append(tt); pp.append(rr); tc.append(pp); tr.append(tc)
  t.append(tr)
 body.append(t); p('')
p('Real-Time American Sign Language Recognition Using Hand Landmark-Based Residual MLP and Temporal CNN Models','Title')
p('Frenjoice Y. Case, Antonio B. Lentejas III, and Xian Reel B. Lines',size=11,center=True)
p('[AFFILIATIONS AND CONTACT DETAILS TO BE PROVIDED]',size=9,center=True)
x=p(''); x.find('w:pPr',ns).append(first)
p('Abstract—This article examines a hand landmark-based approach to real-time American Sign Language (ASL) recognition for ASignX. The planned study addresses static hand configurations with a residual multilayer perceptron (MLP) and dynamic signs with a temporal convolutional neural network (CNN). [VERIFY AND COMPLETE: dataset sources, class inventory, sample counts, preprocessing, training procedure, and evaluation split.] Evaluation will report classification accuracy, precision, recall, F1-score, confusion matrices, and recognition latency under a documented test protocol. [INSERT VERIFIED RESULTS AND THEIR TEST-SET CONTEXT.] [INSERT A CONCLUSION SUPPORTED BY THOSE RESULTS.]','Abstract')
p('Index Terms—American Sign Language, computer vision, deep learning, gesture recognition, hand landmarks, temporal convolutional neural networks.','Abstract')
p('[COLLABORATION NOTE: Bracketed prompts are editable tasks. Replace them with verified content before submission. Numerical results are intentionally unfilled pending the latest manuscript and original experimental outputs.]',size=9)
h('I. INTRODUCTION')
sub('A. Research Background')
p('ASignX provides the application context for this study of real-time ASL recognition. The article focuses on the recognition pipeline and its experimental evaluation. Static signs are represented by hand configurations, while dynamic signs require information about movement over time. These two recognition tasks motivate separate spatial and temporal modeling approaches.')
p('[ADD EVIDENCE: Explain the learner-facing recognition problem, intended users, and scope of the supported sign vocabulary. Cite verified sources for background claims.]')
sub('B. Research Gap')
p('[TO WRITE: Synthesize limitations of the selected prior studies, then state the specific gap addressed by the proposed pipeline. Distinguish vocabulary coverage, signer independence, latency, and deployment setting. Avoid claiming novelty until the literature comparison is complete.]')
sub('C. Research Contributions')
p('The planned contributions are a documented landmark preprocessing pipeline, a static residual MLP and dynamic temporal CNN recognition approach, and a reproducible evaluation of classification performance and latency in ASignX. [VERIFY: Retain only contributions supported by the final implementation and experiments.]')
h('II. RELATED WORK')
sub('A. ASL Recognition')
p('[TO WRITE: Compare verified static and dynamic ASL recognition studies. Identify each dataset, vocabulary, participant population, evaluation protocol, and limitations. Insert numbered citations in order of first appearance.]')
sub('B. Hand Landmark Detection')
p('[TO WRITE: Describe the landmark detector actually used, its version, coordinate outputs, and known failure modes. Cite its primary publication or official technical documentation. Explain why landmark features suit this study without asserting an unmeasured advantage over image-based methods.]')
sub('C. Deep Learning Approaches')
p('[TO WRITE: Review MLP/residual approaches for spatial landmarks and temporal convolution for sequences. Connect each comparison to the final architectures. Separate results under comparable protocols from results on different datasets.]')
h('III. METHODOLOGY')
fig(1,'Proposed recognition framework','Insert the verified capture → landmarks → preprocessing → static/dynamic inference → ASignX feedback pipeline')
sub('A. Dataset Collection')
p('[REQUIRED DATA: Name each dataset or collection source and license; list all static/dynamic classes; report participants, sessions, devices, recording conditions, original samples, exclusions, and final sample counts. Distinguish independent recordings from frames and augmented samples. Document consent and applicable ethics procedures.]')
table('I','Dataset composition and distribution',['Subset','Classes','Samples'],[['Static','[Class list/count]','[Count and unit]'],['Dynamic','[Class list/count]','[Count and unit]']])
sub('B. Data Preprocessing')
p('[VERIFY IMPLEMENTATION: Describe coordinate normalization, translation/scale handling, handedness treatment, missing-landmark policy, temporal sampling, sequence length, padding, and augmentation. State which operations are learned from training data and how identical transforms are applied to validation/test data.]')
sub('C. Feature Extraction')
p('[REQUIRED DETAILS: Specify landmark count, coordinates per landmark, coordinate reference system, feature ordering, derived features, and final tensor shape for each model. State how a dynamic sequence begins and ends.]')
fig(2,'Hand-landmark extraction and preprocessing','Insert actual labeled landmarks and preprocessing stages with verified input/output dimensions')
sub('D. Static Recognition Model')
p('The planned static recognizer uses a residual MLP to classify hand landmark features. [VERIFY: Document the input dimension, hidden layers, activation functions, residual connections and projection rules, normalization, dropout, output classes, parameter count, and decision threshold.]')
fig(3,'Residual MLP model architecture','Insert the implemented layer graph and residual paths; label tensor dimensions')
sub('E. Dynamic Recognition Model')
p('The planned dynamic recognizer uses a temporal CNN to classify sequences of hand landmark features. [VERIFY: Document sequence length, temporal kernels, channels, strides, padding, dilation if used, pooling, classifier, parameter count, and rejection logic.]')
fig(4,'Temporal CNN model architecture','Insert implemented temporal blocks and sequence dimensions')
sub('F. Model Training and Validation')
p('[REQUIRED EXPERIMENT RECORD: Report split strategy and counts, random seed, optimizer, learning rate/schedule, batch size, epochs, loss, early stopping, checkpoint selection, software versions, and training hardware. Group related recordings and participants appropriately to prevent leakage. Apply augmentation only after partitioning.]')
table('II','Dataset partitioning',['Partition','Static samples','Dynamic samples'],[['Training','[Count / %]','[Count / %]'],['Validation','[Count / %]','[Count / %]'],['Test','[Count / %]','[Count / %]']])
p('[VERIFY: State whether signers are disjoint across partitions. A random frame split does not establish performance on unseen signers.]')
table('III','Model architecture and hyperparameters',['Setting','Static MLP','Temporal CNN'],[['Input shape','[Verify]','[Verify]'],['Layers / parameters','[Verify]','[Verify]'],['Optimizer / rate','[Verify]','[Verify]'],['Batch / epochs','[Verify]','[Verify]']])
sub('G. Performance Metrics')
p('Report accuracy as the proportion of correctly classified test samples. For each class, report precision, recall, F1-score, and support, with the averaging convention specified for aggregate scores. Identify how zero-denominator cases are handled. Use confusion matrices with a documented class order and normalization convention.')
p('Measure latency with an explicit timing boundary. Separate model inference from landmark extraction, preprocessing, transport, and interface rendering when those stages are measured. [ADD: repetitions, warm-up policy, hardware, input rate, summary statistics, and test conditions.]')
h('IV. RESULTS AND DISCUSSION')
sub('A. Static Model Performance')
p('[INSERT VERIFIED STATIC RESULTS: Identify the frozen checkpoint and held-out test set. Report accuracy and aggregate classification metrics with sample counts. Compare training and validation behavior before interpreting test performance. Do not substitute training accuracy for test accuracy.]')
table('IV','Static classification performance',['Metric','Value','Evidence'],[['Accuracy','[Pending]','[Test run / n]'],['Precision / recall / F1','[Pending]','[Averaging rule]']])
fig(5,'Model training and validation curves','Insert logged loss and accuracy curves for both models; identify runs and selected epochs')
sub('B. Dynamic Model Performance')
p('[INSERT VERIFIED DYNAMIC RESULTS: State the evaluated vocabulary, test sequence count, and whether evaluation was closed-set and signer independent. Perfect performance in a finite closed-set test would not establish perfect real-world recognition or rejection of unknown signs.]')
table('V','Dynamic classification performance',['Metric','Value','Evidence'],[['Accuracy','[Pending]','[Test run / n]'],['Precision / recall / F1','[Pending]','[Averaging rule]']])
sub('C. Confusion Matrix Analysis')
p('[INSERT ANALYSIS: Identify the most frequent errors from the actual matrices. Discuss plausible causes as interpretations, supported where possible by reviewed examples. Provide per-class support and do not generalize from a class with few samples.]')
fig(6,'Static recognition confusion matrix','Insert actual held-out predictions; label axes, class order, and raw/normalized values')
fig(7,'Dynamic recognition confusion matrix','Insert actual sequence-level held-out predictions with class labels and supports')
table('VI','Per-class classification metrics',['Class / model','P / R / F1','Support'],[['[Repeat for every class]','[Verified values]','[Test count]']])
sub('D. Recognition Latency')
p('[INSERT MEASURED LATENCY: Report the same timing definition for both models, distinguish per-frame and per-sequence measurements, and connect the observed latency to application behavior only under the documented hardware and capture conditions.]')
table('VII','Recognition latency',['Pipeline / unit','Latency','Conditions'],[['Static / [unit]','[Mean / spread]','[Device / n]'],['Dynamic / [unit]','[Mean / spread]','[Device / n]']])
fig(8,'Real-time recognition implementation in ASignX','Insert an actual consent-safe application screenshot with predicted label and feedback')
table('VIII','Comparison with related studies',['Study / protocol','Task / dataset','Metric'],[['[Verified citation]','[Comparable scope]','[Published value]'],['This study','[Verified scope]','[Verified value]']])
p('[COMPARISON NOTE: Report dataset and split differences explicitly. Do not rank methods using incompatible vocabularies, metrics, or test protocols.]')
sub('E. Limitations')
p('[VERIFY AND DISCUSS: Dataset diversity, signer overlap, lighting, camera position, occlusion, left/right-hand variation, unknown signs, transition movements, and deployment hardware. State whether continuous signing, two-handed signs, and nonmanual features fall outside the evaluated scope. Separate tested limitations from plausible risks requiring future evaluation.]')
h('V. CONCLUSION AND FUTURE WORK')
p('[TO COMPLETE AFTER RESULTS: Summarize the verified method and findings, identify the evaluated scope, and state the main limitation. Add specific future experiments such as unseen-signer testing, broader recording conditions, unknown-sign rejection, baseline comparisons, and deployment profiling. Do not introduce new numerical findings here.]')
h('ACKNOWLEDGMENT')
p('[ADD CONFIRMED ACKNOWLEDGMENTS: Contributors, institutional support, funding, and any required disclosure. Obtain consent to name individuals. Remove this paragraph or section if not applicable.]')
h('REFERENCES')
p('[REFERENCE TASK: Add verified sources using IEEE numbering in citation order. Include the landmark detector, residual learning and temporal-model sources actually relied upon, dataset sources, related ASL studies, and the source manuscript if cited. The slots below are prompts, not bibliographic records.]',size=9)
p('[1] [Authors], “[Verified article title],” [Publication], vol. [ ], no. [ ], pp. [ ], [year], doi: [ ].',size=8)
p('[2] [Dataset creator], “[Dataset title],” [version/year], [Repository]. [Online]. Available: [Verified URL or DOI].',size=8)
p('[3] [Add further verified references and corresponding in-text citations.]',size=8)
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
out=base.parent/'ASignX-Data-Science-Article.docx'
with ZipFile(out,'w',ZIP_DEFLATED) as dest:
 for name,data in parts.items():dest.writestr(name,data)
print(out.resolve())
