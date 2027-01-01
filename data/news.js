/* ---------------------------------------------------------------
   Lab announcements: recent items on Home, permanent history in news.html.

   The band shows the NEWS_MAX_ITEMS newest items, but only while at
   least one of them is younger than NEWS_WINDOW_DAYS. So posting
   something fresh brings the previous couple of items back up with it,
   and once everything has been quiet for that long the whole band
   collapses to the All news link. Keep old entries here: news.html reads
   the same list without expiry or the home item limit. Future-dated items
   remain hidden on both pages until their publication date.

   Add an item at the top:

     {
       date: "2026-09-15",                 // YYYY-MM-DD, the day it happened
       title: {
         en: "Paper accepted to Automatica.",
         ko: "Automatica 논문 게재 확정.",
       },
       href: "publications.html",          // optional, omit for plain text
     },

   Notes
   - `date` is read as a local calendar day, so there is no timezone drift.
   - An item dated in the future stays hidden until that day arrives, so
     something can be queued up in advance.
   - `title` follows the language toggle. A plain string is shown as-is
     in both languages.
   - `links: [{ label: { en, ko }, href }]` adds inline link badges after the title.
     For a specific paper, use `publications.html?q=` plus its encoded DOI.
   - Optional `gallery: { albumId: "ebrc-home-2024", photoId: "ebrc-home-2024-3" }`
     links to an existing album/photo; omit photoId for the whole album.
     Register photos and captions only in data/gallery.js, never duplicate them here.
     A Gallery upload does not create a news announcement automatically.
   - Award news names students, the event and the award; omit paper titles and long background.
   - Use full sentences: completed updates end in Korean ~했습니다. and use English past tense.
   - Newest first is not required; the list is sorted by date anyway.
   --------------------------------------------------------------- */

/* How new an item has to be to hold the band open, in days. */
const NEWS_WINDOW_DAYS = 30;

/* How many items the band shows at most, newest first. The rest stay in
   the list below without appearing on the page. */
const NEWS_MAX_ITEMS = 3;

const NEWS = [
  {
    // Announcement date; the certificate states the conference dates, not an individual award date.
    date: "2026-12-27",
    title: {
      en: "Jaemin Roh, Sun Gene Park and Jinwoong Lee won the Outstanding Paper Award at ICT4sHealth 2026.",
      ko: "노재민·박순진·이진웅 학생이 ICT4sHealth 2026에서 우수논문상을 수상했습니다.",
    },
    gallery: { albumId: "ict4shealth-2026", photoId: "ict4shealth-2026-5" },
  },
  {
    date: "2026-09-07",
    title: {
      en: "Professor Seok Young Lee of the Department of Artificial Intelligence and Information Technology published a paper on stability theory for asynchronous sampled-data systems in a top 1% journal.",
      ko: "지능정보융합학과 이석영 교수가 상위 1% 학술지에 비동기 샘플드데이터 시스템 안정성 이론 논문을 게재했습니다.",
    },
    links: [
      {
        label: { en: "News article", ko: "기사 원문" },
        href: "https://www.sejong.ac.kr/news/people/faculty.do?mode=view&articleNo=892863",
      },
      {
        label: { en: "Publication", ko: "해당 논문" },
        href: "publications.html?q=10.1016%2Fj.matcom.2025.11.031",
      },
    ],
  },
  {
    date: "2026-09-07",
    title: {
      en: "The ICaR Lab website was redesigned.",
      ko: "지능제어 및 로보틱스 연구실 홈페이지를 새롭게 개편했습니다.",
    },
  },
  {
    // Official award ceremony date (program p. 8); the certificate gives only the conference range.
    // https://se.sch.ac.kr/xe/EBRC/EBRC2024_program.pdf
    date: "2024-06-25",
    title: {
      en: "Dong Hee Seo and Jin Woong Lee won the Best Poster Paper Award at EBRC 2024.",
      ko: "서동희·이진웅 학생이 EBRC 2024에서 최우수 포스터 논문상을 수상했습니다.",
    },
    gallery: { albumId: "ebrc-home-2024", photoId: "ebrc-home-2024-3" },
  },
  {
    // Recipient, award and exact date are printed on the existing Gallery plaque.
    date: "2022-10-20",
    title: {
      en: "Professor Seok Young Lee won the Young Researcher Award from the Information and Control Section of the Korean Institute of Electrical Engineers.",
      ko: "이석영 교수가 대한전기학회 정보 및 제어부문회 신진연구자상을 수상했습니다.",
    },
    gallery: { albumId: "cics-2022", photoId: "cics-2022-3" },
  },
];
