"""Generates tools/gform/FormA_aligned.gs, a Google Apps Script that builds a Google Form identical to
Questionnaire A (Appendix D) as implemented in the system. Every text comes from the system's seed data
(database/sqlserver/02_seed_reference.sql) and consent page, so the form and the system cannot drift apart.

    python3 tools/gform/make_form_script.py
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[2]
sql = (ROOT / 'database/sqlserver/02_seed_reference.sql').read_text()

def rows(table):
    a = sql.index(f'INSERT INTO careerpath.{table}'); b = sql.index(';\n', a)
    return re.findall(r"\(([^()]*(?:\([^()]*\)[^()]*)*)\)", sql[a:b].split('VALUES', 1)[1])

def strs(r):
    return [x.replace("''", "'") for x in re.findall(r"'((?:[^']|'')*)'", r)]

pathways = {int(r.split(',')[0]): strs(r)[1] for r in rows('pathways')}
comps = []
for r in rows('competencies'):
    p = [x.strip() for x in r.split(',')]
    comps.append({'id': int(p[0]), 'code': strs(r)[0], 'pathway': int(p[2]), 'name': strs(r)[1]})
levels = {}
for r in rows('competency_level_descriptions'):
    p = r.split(','); levels[(int(p[0]), int(p[1]))] = strs(r)[0]
scale = {int(r.split(',')[0]): strs(r)[0] for r in rows('proficiency_scale')}
survey = [{'code': strs(r)[0], 'type': strs(r)[1], 'text': strs(r)[2]} for r in rows('survey_items')]
sus = [strs(r)[0] for r in rows('sus_items')]
courses = [{'no': int(r.split(',')[1]), 'code': strs(r)[0], 'title': strs(r)[1]} for r in rows('courses')]
grades = [re.match(r'\s*([\d.]+)', r).group(1) for r in rows('grade_conversion')]

consent = """About this form. This form reproduces Parts I to IV of Questionnaire A for a pilot test of the wording. It does not compute results. The readiness ranking, match scores, requirement fit scores, competency gaps, learning resources and Part V are available only in the web system (link on the last page).

Purpose of the study. You are invited to take part in a study by BSIT students of the Polytechnic University of the Philippines Quezon City (PUPQC). The study develops and evaluates a web-based system that ranks four IT career pathways (Software Development, Technical Support, Systems Analysis, and Data) based on competency self-ratings and academic grades. It also shows free learning resources linked to your largest competency gaps. The study also describes the challenges and strategies of BSIT students and graduates in choosing a pathway. Your data are used only for this purpose.

Who may take part. 4th-year BSIT students of PUPQC enrolled this academic year (BSIT Graduating Students) and BSIT graduates of PUPQC who graduated within the last 12 months (BSIT Fresh Graduates).

Data collected. Your respondent status, expected or actual graduation date, and, if you are a BSIT Fresh Graduate and choose to answer, the pathway of your current job (Part I); your answers on career challenges and strategies (Part II); your competency self-ratings (Part III); and your final grades in the listed BSIT courses (Part IV). You are not asked for your student number or your e-mail address. The questionnaire takes about 30 to 40 minutes.

Voluntary participation. Taking part is voluntary. You may stop at any time without penalty. For BSIT Graduating Students, taking part is not a course requirement and has no effect on your grades or class standing. Your professors only announce the study, and they will not know whether you took part.

Who has access. Only the researchers can access your individual responses. This form is hosted by Google as a processor of personal data. Results are reported only in summary form.

How long the data are kept. Your data are kept until the study is completed, and are then deleted from the system and from the research files.

Your rights. Under the Data Privacy Act of 2012 (Republic Act No. 10173), you have the right to be informed about how your data are processed, to access your data, to have incorrect data corrected, and to withdraw your consent and have your responses removed before data analysis. You may also object to the processing of your data and file a complaint with the National Privacy Commission.

Contact. For questions, to exercise your rights, or to withdraw, e-mail the research team through the team lead, Kendall Xavier R. Solis, at kendall.x.r.solis@gmail.com. For data protection concerns, you may also contact the Data Protection Officer of the Polytechnic University of the Philippines."""

data = {
    'title': 'Appendix D. Questionnaire A: Web-Based Career Pathway Recommendation',
    'consent': consent,
    'eligible': 'I confirm that I am either (a) a 4th-year BSIT student of PUP Quezon City enrolled this academic year, or (b) a BSIT graduate of PUP Quezon City who graduated within the last 12 months.',
    'participate': 'I have read this statement and I agree to take part in the study.',
    'expert': 'I agree that my anonymized profile may be reviewed by field experts. (optional; you may take part even if you leave this box unchecked)',
    'pathways': pathways, 'comps': comps, 'levels': {f'{k[0]}-{k[1]}': v for k, v in levels.items()},
    'scale': scale, 'survey': survey, 'sus': sus, 'courses': courses, 'grades': grades,
}

gs = r'''/**
 * Builds Questionnaire A (Appendix D) as a Google Form, 1:1 with the paper and the system.
 * Generated by tools/gform/make_form_script.py from the system's database seed. Do not edit the texts here;
 * change the seed and regenerate, so the form, the paper and the system stay identical.
 *
 * Use: script.google.com → New project → paste this file → set SYSTEM_URL → Run buildFormA.
 * For a pilot test or instrument review only (docs/GFORM_ALIGNMENT.md, option B): the results and Part V
 * exist only in the system.
 */
var SYSTEM_URL = 'https://YOUR-SYSTEM-ADDRESS';   // e.g. the Vercel address, or http://<Mac IP>:3000 on the same Wi-Fi
var D = __DATA__;

function buildFormA() {
  var form = FormApp.create(D.title);
  form.setDescription(D.consent)
      .setCollectEmail(false)
      .setLimitOneResponsePerUser(false)
      .setProgressBar(true)
      .setShowLinkToRespondAgain(false)
      .setConfirmationMessage('Thank you for answering the pilot form. To see results, use the web system: ' + SYSTEM_URL);

  // Consent: two required boxes, one optional box (Appendix D).
  form.addCheckboxItem().setTitle('Consent').setChoiceValues([D.eligible]).setRequired(true);
  form.addCheckboxItem().setTitle('Agreement to take part').setChoiceValues([D.participate]).setRequired(true);
  form.addCheckboxItem().setTitle('Optional expert review').setChoiceValues([D.expert]).setRequired(false);

  // Part I. Demographic profile.
  var p1 = form.addPageBreakItem().setTitle('Part I. Demographic Profile');
  var status = form.addMultipleChoiceItem().setTitle('1. Respondent status (choose one)').setRequired(true);
  var months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  form.addListItem().setTitle('2. Graduation date: month (expected if you are a BSIT Graduating Student, actual if you are a BSIT Fresh Graduate)')
      .setChoiceValues(months).setRequired(true);
  var y = new Date().getFullYear(), years = [];
  for (var k = y - 2; k <= y + 2; k++) years.push(String(k));
  form.addListItem().setTitle('2. Graduation date: year').setChoiceValues(years).setRequired(true);

  var pJob = form.addPageBreakItem().setTitle('Part I, item 3 (BSIT Fresh Graduates only)');
  form.addMultipleChoiceItem()
      .setTitle('3. Optional: Which pathway is your current job in? Do not write your job title or employer.')
      .setChoiceValues([D.pathways['1'], D.pathways['2'], D.pathways['3'], 'Data (analytics and database)',
                        'Other IT job', 'Non-IT job', 'Not working now']).setRequired(false);

  // Part II.
  var p2 = form.addPageBreakItem().setTitle('Part II. Challenges and Strategies in Choosing an IT Career Pathway')
      .setHelpText('Check the box beside each statement that applies to you. Check all that apply. Leave the box blank if the statement does not apply to you. If your answer is not listed, write it in the "Others" row.');
  status.setChoices([status.createChoice('BSIT Graduating Student (4th-year BSIT student enrolled this academic year)', p2),
                     status.createChoice('BSIT Fresh Graduate (graduated within the last 12 months)', pJob)]);
  ['challenge', 'strategy'].forEach(function (t) {
    form.addCheckboxItem().setTitle(t === 'challenge' ? 'A. Challenges' : 'B. Strategies')
        .setChoiceValues(D.survey.filter(function (s) { return s.type === t; }).map(function (s) { return s.text; }))
        .showOtherOption(true).setRequired(false);
  });

  // Part III: 22 competencies, five levels each.
  var general = [1,2,3,4,5].map(function (l) { return l + ' - ' + D.scale[String(l)]; }).join('\n');
  form.addPageBreakItem().setTitle('Part III. Competency Self-Assessment')
      .setHelpText('For each competency, read the five level descriptions and choose the number (1 to 5) of the one that best describes you now. Answer honestly. Your answers are not graded, and a realistic rating gives you a more useful recommendation.\n\nAll 22 competencies use the same five levels. If the general level and the specific description seem different, follow the specific description.\n\n' + general);
  var last = 0;
  D.comps.forEach(function (c) {
    if (c.pathway !== last) { form.addSectionHeaderItem().setTitle(D.pathways[String(c.pathway)]); last = c.pathway; }
    var help = [1,2,3,4,5].map(function (l) { return l + ': ' + D.levels[c.id + '-' + l]; }).join('\n');
    form.addScaleItem().setTitle(c.code + '. ' + c.name).setHelpText(help).setBounds(1, 5).setRequired(true);
  });

  // Part IV: 17 courses.
  form.addPageBreakItem().setTitle('Part IV. Academic Grade Intake')
      .setHelpText('Enter your final grade in each listed course that you completed up to the end of the previous semester, using the PUP grading system. If a course has no final grade, choose one of the two options instead:\n- Not yet taken or in progress: the course is still ahead in your program, or you are taking it this semester. It is not counted as a weakness.\n- Did not pass or not taken: you took the course but did not pass it, or you did not take it and will not take it (for example, an elective you did not choose).\nCopy each grade from your official grade record (for example, the PUP Student Information System or your printed copy of grades). Do not guess a grade. The course titles follow the PUPQC BSIT curriculum (2022 onward).');
  var choices = D.grades.concat(['Not yet taken or in progress', 'Did not pass or not taken']);
  D.courses.forEach(function (c) {
    form.addListItem().setTitle(c.no + '. ' + c.code + ' ' + c.title).setChoiceValues(choices).setRequired(true);
  });
  form.addCheckboxItem().setTitle('Confirmation').setChoiceValues(['I copied my grades from my official grade record.']).setRequired(true);

  // Results and Part V are in the system only.
  form.addPageBreakItem().setTitle('End of the pilot form')
      .setHelpText('Submit this form. Results and Part V (System Usability Scale and one additional item) are only in the web system at ' + SYSTEM_URL + ', where Part V is answered after the results are viewed.');

  Logger.log('Edit:    ' + form.getEditUrl());
  Logger.log('Respond: ' + form.getPublishedUrl());
}
'''.replace('__DATA__', json.dumps(data, ensure_ascii=False, indent=1))

out = ROOT / 'tools/gform/FormA_aligned.gs'
out.write_text(gs)
print(out.relative_to(ROOT), '-', len(comps), 'competencies,', len(survey), 'Part II items,', len(courses), 'courses')
