-- =============================================================================
-- 07_seed_resources.sql — gap-linked learning resources (2 to 3 per competency)
--   All links answered HTTP 200 on 2026-11-26 (automatic link check only).
--   checked_on is left NULL on purpose: Section 3.5 Step 4 requires the
--   researchers to confirm on the day of checking that each resource is open,
--   usable by Philippine 4th-year students and fresh graduates, and free.
--   Use careerpath.sp_verify_resource @resource_id, @checked_on after checking each one.
-- =============================================================================
SET NOCOUNT ON;

INSERT INTO careerpath.learning_resources (competency_id, title, provider, url, resource_type)
SELECT c.competency_id, v.title, v.provider, v.url, v.rtype
FROM (VALUES
 ('SD1','CS50x: Introduction to Computer Science','Harvard University','https://cs50.harvard.edu/x/','course'),
 ('SD1','JavaScript Algorithms and Data Structures','freeCodeCamp','https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/','course'),
 ('SD1','Interactive Python tutorial','LearnPython.org','https://www.learnpython.org/','practice'),
 ('SD2','The Odin Project (full-stack curriculum)','The Odin Project','https://www.theodinproject.com/','course'),
 ('SD2','Learn web development','MDN Web Docs','https://developer.mozilla.org/en-US/docs/Learn_web_development','tutorial'),
 ('SD2','Android Basics with Compose','Android Developers','https://developer.android.com/courses/android-basics-compose/course','course'),
 ('SD3','SQLBolt interactive SQL lessons','SQLBolt','https://sqlbolt.com/','practice'),
 ('SD3','PostgreSQL Tutorial','PostgreSQL Tutorial','https://www.postgresqltutorial.com/','tutorial'),
 ('SD3','SQL Tutorial','W3Schools','https://www.w3schools.com/sql/','tutorial'),
 ('SD4','Debug JavaScript with Chrome DevTools','Chrome for Developers','https://developer.chrome.com/docs/devtools/javascript','tutorial'),
 ('SD4','unittest: unit testing framework','Python documentation','https://docs.python.org/3/library/unittest.html','documentation'),
 ('SD4','Quality Assurance certification','freeCodeCamp','https://www.freecodecamp.org/learn/quality-assurance/','course'),
 ('SD5','Learn Git Branching','learngitbranching.js.org','https://learngitbranching.js.org/','practice'),
 ('SD5','Pro Git book','git-scm.com','https://git-scm.com/book/en/v2','documentation'),
 ('SD5','GitHub Skills','GitHub','https://skills.github.com/','course'),
 ('SD6','Technical Writing courses','Google for Developers','https://developers.google.com/tech-writing','course'),
 ('SD6','Write the Docs guide','Write the Docs','https://www.writethedocs.org/guide/','documentation'),
 ('TS1','Install Ubuntu Desktop','Ubuntu','https://ubuntu.com/tutorials/install-ubuntu-desktop','tutorial'),
 ('TS1','Windows client deployment documentation','Microsoft Learn','https://learn.microsoft.com/en-us/windows/deployment/','documentation'),
 ('TS2','CompTIA A+ 220-1101 training course','Professor Messer','https://www.professormesser.com/free-a-plus-training/220-1101/220-1101-video/220-1101-training-course/','video'),
 ('TS2','Repair guides','iFixit','https://www.ifixit.com/Guide','tutorial'),
 ('TS3','Windows client troubleshooting documentation','Microsoft Learn','https://learn.microsoft.com/en-us/troubleshoot/windows-client/welcome-windows-client','documentation'),
 ('TS3','CompTIA A+ 220-1101 training course (troubleshooting sections)','Professor Messer','https://www.professormesser.com/free-a-plus-training/220-1101/220-1101-video/220-1101-training-course/','video'),
 ('TS4','Networking Basics','Cisco Networking Academy','https://www.netacad.com/courses/networking-basics','course'),
 ('TS4','CompTIA Network+ N10-009 training course','Professor Messer','https://www.professormesser.com/network-plus/n10-009/n10-009-video/n10-009-training-course/','video'),
 ('TS5','Customer service courses','HubSpot Academy','https://academy.hubspot.com/courses/customer-service','course'),
 ('TS5','IT service management guide','Atlassian','https://www.atlassian.com/itsm','tutorial'),
 ('TS6','Incident management guide','Atlassian','https://www.atlassian.com/itsm/incident-management','tutorial'),
 ('TS6','Service request management guide','Atlassian','https://www.atlassian.com/itsm/service-request-management','tutorial'),
 ('SA1','Product requirements guide','Atlassian','https://www.atlassian.com/agile/product-management/requirements','tutorial'),
 ('SA1','Business analysis blogs','IIBA','https://www.iiba.org/business-analysis-blogs/','tutorial'),
 ('SA2','What is BPMN?','Visual Paradigm','https://www.visual-paradigm.com/guide/bpmn/what-is-bpmn/','tutorial'),
 ('SA2','BPMN resources','BPMN.org','https://www.bpmn.org/','documentation'),
 ('SA3','What is UML?','Visual Paradigm','https://www.visual-paradigm.com/guide/uml-unified-modeling-language/what-is-uml/','tutorial'),
 ('SA3','User stories with examples','Atlassian','https://www.atlassian.com/agile/project-management/user-stories','tutorial'),
 ('SA4','What is a feasibility study?','IBM','https://www.ibm.com/think/topics/feasibility-study','tutorial'),
 ('SA4','How to conduct a feasibility study','Asana','https://asana.com/resources/feasibility-study','tutorial'),
 ('SA5','Team Playbook','Atlassian','https://www.atlassian.com/team-playbook','practice'),
 ('SA5','Team Playbook plays (workshops for alignment and communication)','Atlassian','https://www.atlassian.com/team-playbook/plays','practice'),
 ('DA1','Intro to SQL','Kaggle Learn','https://www.kaggle.com/learn/intro-to-sql','course'),
 ('DA1','SQL Tutorial for data analysis','Mode','https://mode.com/sql-tutorial','tutorial'),
 ('DA1','SQLBolt interactive SQL lessons','SQLBolt','https://sqlbolt.com/','practice'),
 ('DA2','Intro to Database Systems (CMU 15-445)','Carnegie Mellon University','https://15445.courses.cs.cmu.edu/','course'),
 ('DA2','PostgreSQL tutorial (official documentation)','PostgreSQL','https://www.postgresql.org/docs/current/tutorial.html','documentation'),
 ('DA2','PostgreSQL Tutorial','W3Schools','https://www.w3schools.com/postgresql/','tutorial'),
 ('DA3','Data Cleaning','Kaggle Learn','https://www.kaggle.com/learn/data-cleaning','course'),
 ('DA3','Pandas','Kaggle Learn','https://www.kaggle.com/learn/pandas','course'),
 ('DA4','Statistics and probability','Khan Academy','https://www.khanacademy.org/math/statistics-probability','course'),
 ('DA4','Introductory Statistics 2e','OpenStax','https://openstax.org/details/books/introductory-statistics-2e','documentation'),
 ('DA5','Data Visualization','Kaggle Learn','https://www.kaggle.com/learn/data-visualization','course'),
 ('DA5','Get started with Power BI','Microsoft Learn','https://learn.microsoft.com/en-us/training/paths/get-started-power-bi/','course'),
 ('DA5','Data Visualization certification','freeCodeCamp','https://www.freecodecamp.org/learn/data-visualization/','course')
) AS v(code, title, provider, url, rtype)
JOIN careerpath.competencies c ON c.code = v.code;
GO
