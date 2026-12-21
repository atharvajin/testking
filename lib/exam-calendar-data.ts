import type { CalendarEvent, CalendarExam, Milestone } from "@/lib/exam-calendar";

// Curated official schedules. Update this review date together with the source-backed events.
export const CALENDAR_REVIEWED_ON = "2026-12-05";
export const DEFAULT_CALENDAR_EXAMS = ["snap-2026","xat-2027"];
const SNAP="https://www.snaptest.org/snap-important-dates";
const XAT="https://xatonline.in/?open-reg=";
const UPSC="https://upsc.gov.in/uploads/2026/06/Calendar-Year-2027-Engl-200526.pdf";
const JEE="https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf";
const GATE="https://gate2027.iitm.ac.in/important_dates";
const IBPS="https://www.ibps.in/wp-content/uploads/IBPS_CALENDAR_2026-27_final.pdf";
const CLAT="https://s3.ap-south-1.amazonaws.com/files2027.consortiumofnlus.ac.in/sites/consortiumofnlus.ac.in/entity-uploads/notification/attachment/Attachment_1dac1b4bd2ba4bd6bd909922e203e48c_85197.pdf";
const CMAT="https://cdnbbsr.s3waas.gov.in/s3a381c2c35c9157f6b67fd07d5a200ae1/uploads/2026/11/202611251159357847.pdf";
const MBA_CET="https://cetcell.mahacet.org/wp-content/uploads/2026/11/DATES-OF-COMMENCEMENT-OF-MAHA-CET-2027-16-NOV-2026.pdf";

export const CALENDAR_EXAMS: CalendarExam[] = [
  {id:"cmat-2027",name:"CMAT 2027",shortName:"CMAT",category:"Management",description:"Common Management Admission Test",searchTerms:"NTA CMAT MBA PGDM innovation entrepreneurship",color:"cyan",officialUrl:"https://cmat.nta.nic.in/"},
  {id:"mah-mba-cet-2027",name:"MAH MBA CET 2027",shortName:"MAH MBA CET",category:"Management",description:"Maharashtra MBA/MMS entrance",searchTerms:"Maharashtra MBA MMS PGDM PGCM JBIMS CET",color:"violet",officialUrl:"https://cetcell.mahacet.org/"},
  {id:"ssc-gd-2027",name:"SSC GD 2027",shortName:"SSC GD",category:"Government",description:"Constable CBE; final notification awaited",searchTerms:"SSC GD CAPF constable general duty government defence",color:"teal",officialUrl:"https://ssc.gov.in/for-candidates/examination-calendar"},
  {id:"snap-2026",name:"SNAP 2026",shortName:"SNAP",category:"Management",description:"Symbiosis MBA entrance",searchTerms:"SIBM Pune SCMHRD SIIB Symbiosis MBA",color:"indigo",officialUrl:SNAP},
  {id:"xat-2027",name:"XAT 2027",shortName:"XAT",category:"Management",description:"XLRI & participating B-schools",searchTerms:"XLRI Xavier MBA PGDM",color:"rose",officialUrl:XAT},
  {id:"cat-2026",name:"CAT 2026",shortName:"CAT",category:"Management",description:"IIMs & participating B-schools",searchTerms:"IIM MBA PGP Ahmedabad Bangalore Calcutta Indore",color:"amber",officialUrl:"https://iimcat.ac.in/"},
  {id:"jee-2027",name:"JEE Main 2027",shortName:"JEE",category:"College entrance",description:"Engineering, architecture & planning",searchTerms:"NIT IIIT BTech BE BArch engineering January April",color:"cyan",officialUrl:"https://jeemain.nta.nic.in/"},
  {id:"gate-2027",name:"GATE 2027",shortName:"GATE",category:"College entrance",description:"Postgraduate engineering entrance",searchTerms:"IIT IISc MTech PSU engineering",color:"violet",officialUrl:GATE},
  {id:"clat-2027",name:"CLAT 2027",shortName:"CLAT",category:"College entrance",description:"National Law Universities",searchTerms:"NLU NLSIU law LLB LLM",color:"teal",officialUrl:"https://consortiumofnlus.ac.in/"},
  {id:"neet-2027",name:"NEET UG 2027",shortName:"NEET",category:"College entrance",description:"Undergraduate medical entrance",searchTerms:"MBBS BDS medical medicine",color:"rose",officialUrl:"https://neet.nta.nic.in/"},
  {id:"cuet-2027",name:"CUET UG 2027",shortName:"CUET",category:"College entrance",description:"Participating university admissions",searchTerms:"Delhi University DU BHU central university undergraduate",color:"amber",officialUrl:"https://cuet.nta.nic.in/"},
  {id:"mht-cet-2027",name:"MHT CET 2027",shortName:"MHT CET",category:"College entrance",description:"Maharashtra common entrance test",searchTerms:"Maharashtra Mumbai Pune PCM PCB engineering pharmacy",color:"cyan",officialUrl:"https://cetcell.mahacet.org/"},
  {id:"upsc-cse-2027",name:"UPSC Civil Services 2027",shortName:"UPSC CSE",category:"Government",description:"Civil Services: prelims & mains",searchTerms:"IAS IPS IFS civil services UPSC",color:"teal",officialUrl:UPSC},
  {id:"nda-2027",name:"UPSC NDA & NA 2027",shortName:"NDA",category:"Government",description:"National Defence & Naval Academy",searchTerms:"NDA NA defence army navy air force",color:"indigo",officialUrl:UPSC},
  {id:"cds-2027",name:"UPSC CDS 2027",shortName:"CDS",category:"Government",description:"Combined Defence Services",searchTerms:"CDS defence IMA OTA army navy",color:"violet",officialUrl:UPSC},
  {id:"capf-2027",name:"UPSC CAPF AC 2027",shortName:"CAPF",category:"Government",description:"Central Armed Police Forces",searchTerms:"CAPF assistant commandant BSF CRPF CISF",color:"rose",officialUrl:UPSC},
  {id:"ese-2027",name:"UPSC Engineering Services 2027",shortName:"ESE",category:"Government",description:"Engineering Services: prelims & mains",searchTerms:"IES ESE engineering UPSC",color:"cyan",officialUrl:UPSC},
  {id:"ssc-cgl-2027",name:"SSC CGL 2027",shortName:"SSC CGL",category:"Government",description:"Combined Graduate Level recruitment",searchTerms:"SSC CGL staff selection government graduate",color:"amber",officialUrl:"https://ssc.gov.in/for-candidates/examination-calendar"},
  {id:"ibps-rrb-2026",name:"IBPS RRB Office Assistant 2026",shortName:"RRB OA",category:"Government",description:"Regional Rural Banks · CRP RRBs XV",searchTerms:"IBPS RRB clerk office assistant banking",color:"teal",officialUrl:IBPS},
  {id:"ibps-clerk-2026",name:"IBPS CSA / Clerk 2026",shortName:"IBPS CSA",category:"Government",description:"Public-sector banks · CRP CSA XVI",searchTerms:"IBPS clerk CSA customer service associate banking",color:"violet",officialUrl:IBPS},
  {id:"sbi-po-2027",name:"SBI PO 2027",shortName:"SBI PO",category:"Government",description:"State Bank of India recruitment",searchTerms:"SBI PO banking probationary officer",color:"indigo",officialUrl:"https://sbi.co.in/web/careers/current-openings"},
];

function event(examId:string,key:string,kind:Milestone,date:string,title:string,sourceUrl:string,extra:Partial<CalendarEvent>={}): CalendarEvent {
  return {id:`${examId}-${key}`,examId,kind,date,title,sourceUrl,sourceLabel:"Official exam schedule",...extra};
}
function examDays(examId:string,dates:string[],title:string,sourceUrl:string,tentative=false): CalendarEvent[] {
  return dates.map((date,i)=>event(examId,`${title.toLowerCase().replace(/[^a-z0-9]+/g,"-")}-${i+1}`,"exam",date,title,sourceUrl,{tentative}));
}
const upscNote={tentative:true,sourceLabel:"UPSC annual calendar 2027",note:"Annual-calendar schedule; dates may be revised by UPSC. Admit cards and results are announced separately."};
function upscExam(id:string,notification:string,deadline:string,exam:string,title:string):CalendarEvent[] {
  return [event(id,"notification","notification",notification,"Notification scheduled",UPSC,upscNote),event(id,"apply-by","registration",deadline,"Application deadline",UPSC,upscNote),event(id,"exam","exam",exam,title,UPSC,upscNote)];
}
export const CALENDAR_EVENTS: CalendarEvent[] = [
  event("cmat-2027","exam","exam","2027-02-11","CMAT examination",CMAT,{note:"180-minute paper. Bulletin checked 21 December 2026; later NTA notices take precedence."}),
  event("cmat-2027","admit","admit-card","2027-02-04","Scheduled admit-card release",CMAT,{note:"Bulletin schedule; confirm the actual release on the NTA portal."}),
  event("cmat-2027","result","result","2027-02-25","Scheduled result announcement",CMAT,{note:"Bulletin schedule; confirm the actual release on the NTA portal."}),
  event("mah-mba-cet-2027","attempt-1","exam","2027-01-28","First-attempt window",MBA_CET,{endDate:"2027-01-30",tentative:true,note:"Tentative CET Cell schedule, checked 21 December 2026. Your assigned date is on your admit card."}),
  event("mah-mba-cet-2027","attempt-2","exam","2027-04-01","Second-attempt window",MBA_CET,{endDate:"2027-04-03",tentative:true,note:"Tentative CET Cell schedule. Confirm the final timetable and registration rules."}),
  event("ssc-gd-2027","tentative-window","other","2027-01-01","Tentative CBE window — exact dates awaited","https://ssc.gov.in/for-candidates/examination-calendar",{endDate:"2027-03-31",precision:"window",tentative:true,note:"January–March is a calendar window, not an assigned exam date. The 2027 notification and final dates must be confirmed by SSC. Practice currently uses the verified 2026 CBE pattern."}),
  ...["2026-12-07","2026-12-11","2026-12-18"].map((date,i)=>event("snap-2026",`admit-${i+1}`,"admit-card",date,`Attempt ${i+1} admit card`,SNAP,{note:"Scheduled after 3 PM IST. Download from your candidate login."})),
  ...["2026-12-13","2026-12-19","2026-12-26"].map((date,i)=>event("snap-2026",`attempt-${i+1}`,"exam",date,`Attempt ${i+1}`,SNAP,{note:"Use the reporting time and slot printed on your admit card."})),
  event("snap-2026","result","result","2027-01-12","Result announcement",SNAP),
  event("xat-2027","registration-opens","registration","2026-07-15","Registration opens",XAT),
  event("xat-2027","apply-by","registration","2026-12-11","Registration closes","https://xatonline.in/registration"),
  event("xat-2027","admit","admit-card","2026-12-20","Admit card download",XAT,{tentative:true,note:"The official website labels this date tentative."}),
  event("xat-2027","exam","exam","2027-01-03","XAT examination",XAT,{note:"Scheduled 2 PM–5 PM IST; confirm your individual reporting instructions."}),
  event("cat-2026","exam","exam","2026-11-29","CAT examination","https://iimidr.ac.in/wp-content/uploads/2026/11/Admissions-Procedure-PGP-2027-29-Batch.pdf",{sourceLabel:"IIM Indore admission procedure"}),
  event("jee-2027","city-1","other","2026-12-30","Session 1 city intimation",JEE),
  event("jee-2027","admit-1","admit-card","2027-01-13","Session 1 admit card",JEE),
  ...examDays("jee-2027",["2027-01-20","2027-01-21","2027-01-22","2027-01-23","2027-01-24","2027-01-28"],"Session 1 exam day",JEE),
  event("jee-2027","session-2-opens","registration","2027-01-05","Session 2 applications open",JEE),
  event("jee-2027","session-2-closes","registration","2027-02-03","Session 2 application deadline",JEE,{note:"The bulletin specifies 11:50 PM IST. Late-fee applications are a separate window."}),
  event("jee-2027","city-2","other","2027-03-12","Session 2 city intimation",JEE),
  event("jee-2027","admit-2","admit-card","2027-03-25","Session 2 admit card",JEE),
  ...examDays("jee-2027",["2027-04-02","2027-04-03","2027-04-04","2027-04-05","2027-04-06","2027-04-07"],"Session 2 exam day",JEE),
  event("gate-2027","registration-opens","registration","2026-09-02","GOAPS registration opens",GATE),
  event("gate-2027","regular-deadline","registration","2026-10-05","Regular registration deadline",GATE,{note:"Revised closing date shown on the official schedule."}),
  event("gate-2027","city","other","2027-01-04","City allotment notification",GATE),
  ...examDays("gate-2027",["2027-02-06","2027-02-07","2027-02-13","2027-02-14","2027-02-20","2027-02-21"],"GATE exam day",GATE),
  event("gate-2027","result","result","2027-03-19","Result announcement",GATE),
  event("clat-2027","admit","admit-card","2026-11-21","Admit cards available","https://s3.ap-south-1.amazonaws.com/files2027.consortiumofnlus.ac.in/sites/consortiumofnlus.ac.in/entity-uploads/notification/attachment/Attachment_c257b3f8ebd4418cb494aac198f3ef42_54157.pdf",{sourceLabel:"Consortium admit-card notification"}),
  event("clat-2027","exam","exam","2026-12-06","CLAT examination",CLAT,{note:"Scheduled 2 PM–4 PM IST, offline. Follow your admit-card instructions.",sourceLabel:"Consortium examination notification"}),
  ...upscExam("upsc-cse-2027","2027-01-13","2027-02-02","2027-05-23","Civil Services prelims"),
  event("upsc-cse-2027","mains","exam","2027-08-20","Civil Services mains begin",UPSC,{...upscNote,note:"The calendar lists five examination days. Check UPSC's detailed paper timetable."}),
  ...upscExam("nda-2027","2026-12-02","2026-12-22","2027-04-11","NDA & NA I examination"),
  event("nda-2027","notification-2","notification","2027-05-12","NDA & NA II notification",UPSC,upscNote),
  event("nda-2027","deadline-2","registration","2027-06-01","NDA & NA II application deadline",UPSC,upscNote),
  event("nda-2027","exam-2","exam","2027-09-19","NDA & NA II examination",UPSC,upscNote),
  ...upscExam("cds-2027","2026-12-02","2026-12-22","2027-04-11","CDS I examination"),
  event("cds-2027","notification-2","notification","2027-05-12","CDS II notification",UPSC,upscNote),
  event("cds-2027","deadline-2","registration","2027-06-01","CDS II application deadline",UPSC,upscNote),
  event("cds-2027","exam-2","exam","2027-09-19","CDS II examination",UPSC,upscNote),
  ...upscExam("capf-2027","2027-02-17","2027-03-09","2027-07-04","CAPF AC examination"),
  ...upscExam("ese-2027","2026-09-16","2026-10-06","2027-01-31","Engineering Services prelims"),
  event("ese-2027","mains","exam","2027-06-18","Engineering Services mains",UPSC,upscNote),
  ...examDays("ibps-rrb-2026",["2026-12-06","2026-12-12","2026-12-13"],"Office Assistant prelims",IBPS,true),
  event("ibps-rrb-2026","mains","exam","2027-01-30","Office Assistant mains",IBPS,{tentative:true,sourceLabel:"IBPS tentative calendar 2026–27"}),
  ...examDays("ibps-clerk-2026",["2026-10-10","2026-10-11"],"CSA prelims",IBPS,true),
  event("ibps-clerk-2026","mains","exam","2026-12-27","CSA mains",IBPS,{tentative:true,sourceLabel:"IBPS tentative calendar 2026–27"}),
];
