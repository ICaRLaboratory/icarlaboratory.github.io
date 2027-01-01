/* ---------------------------------------------------------------
   Lab members.

   CV controls are optional: `cvPdf` (a PDF committed in this repo, e.g. assets/cv/)
   shows a document icon; `cvUrl` (an external page) shows the site-wide ↗.
   Omit both for a disabled button.
   `photo` is optional -- leave it out and the card shows a
   generated monogram instead. Drop files in assets/img/.
   `nameEn` / `nameKo` follow the selected language; a missing Korean name falls back to English.
   `scholar` and `orcid` are optional; each prints as a link on the card.
   Set `scholar: null` to keep the Google Scholar label without a link.
   For alumni, `nowUrl` optionally links `now` to the employer's HTTPS homepage.
   `byline` is the verified short author name used by publication search.
   `searchAliases` adds verified alternate spellings without changing display names or citations.
   ORCIDs came from the authors' own records on their papers (via Crossref).
   Emails use " at " instead of "@" to slow down scrapers.
   --------------------------------------------------------------- */

const DEG = {
  phd:    { en: "Ph.D. Candidate", ko: "박사과정" },
  ms:     { en: "M.S. Candidate", ko: "석사과정" },
  msDone: { en: "M.S.", ko: "석사" },
  bsDone: { en: "B.S.", ko: "학사" },
  ug:     { en: "Undergraduate Researcher", ko: "학부연구생" },
};

const TOPIC = {
  robotics: "Robotics",
  control:  "Control Theory",
};

const GRAD_STUDENTS = [
  {
    nameEn: "Jin Woong Lee",
    byline: "J. W. Lee",
    searchAliases: ["Jinwoong Lee"], // Existing ICT4sHealth 2026 news/certificate spelling.
    nameKo: "이진웅",
    scholar: "https://scholar.google.com/citations?user=CdS5ZDsAAAAJ",
    orcid: "0009-0008-5503-241X",
    photo: "assets/img/jinwoong-lee.jpg",
    cvUrl: "https://woongpigy.github.io/jinwoong-lee/index.html",
    degree: DEG.phd,
    role: { en: "Lab Manager", ko: "연구실 매니저" },
    email: "jinwoonggg at sju.ac.kr",
    interests: [TOPIC.robotics, TOPIC.control],
  },
  {
    nameEn: "Jae Min Rho",
    byline: "J. M. Rho",
    searchAliases: ["Jaemin Roh"], // Existing ICT4sHealth 2026 news/certificate spelling.
    nameKo: "노재민",
    scholar: "https://scholar.google.com/citations?user=XMcAejEAAAAJ",
    orcid: "0009-0002-3284-338X",
    photo: "assets/img/jaemin-rho.jpg",
    degree: DEG.ms,
    role: "",
    email: "rohjamin at sju.ac.kr",
    interests: [TOPIC.robotics, TOPIC.control],
  },
  {
    nameEn: "Sun Gene Park",
    byline: "S. G. Park",
    nameKo: "박순진",
    scholar: "https://scholar.google.com/citations?user=fUIa0hIAAAAJ",
    orcid: "0009-0000-5533-0259",
    photo: "assets/img/soonjin-park.jpg",
    degree: DEG.ms,
    role: "",
    email: "parksungene at sju.ac.kr",
    interests: [TOPIC.robotics, TOPIC.control],
  },
];

const UNDERGRAD_STUDENTS = [
  /* Add undergraduate researchers here, same shape as above:
     { nameEn: "Gil Dong Hong", nameKo: "홍길동", degree: DEG.ug, interests: [TOPIC.control] },
  */
];

const ALUMNI = [
  {
    nameEn: "Dong Hee Seo",
    byline: "D. H. Seo",
    nameKo: "서동희",
    cvUrl: "https://dhseo0608.github.io/",
    orcid: "0009-0002-3701-7431",
    scholar: "https://scholar.google.com/citations?user=sm2n5yoAAAAJ",
    degree: DEG.msDone,
    graduated: "2025.02",
    interests: [TOPIC.robotics, TOPIC.control],
    now: "",
  },
  {
    nameEn: "Hyuk Mo An",
    byline: "H. M. An",
    nameKo: "안혁모",
    orcid: "0009-0001-3644-9235",
    scholar: null,
    degree: DEG.msDone,
    graduated: "2025.02",
    interests: [TOPIC.robotics, TOPIC.control],
    now: "",
  },
  {
    nameEn: "Dongju Lee",
    nameKo: "이동주",
    degree: DEG.bsDone,
    graduated: "2024.02",
    interests: [TOPIC.robotics],
    now: { en: "eSOL (Japan)", ko: "일본 eSOL" },
    nowUrl: "https://www.esol.com/",
  },
  {
    nameEn: "Jongwon Baek",
    nameKo: "백종원",
    degree: DEG.bsDone,
    graduated: "2021.02",
    interests: [TOPIC.robotics],
    now: "TEL",
    nowUrl: "https://www.tel.com/kr.html",
  },
];
