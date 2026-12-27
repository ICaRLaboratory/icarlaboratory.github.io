/* ---------------------------------------------------------------
   Photo albums, newest first.

   Drop web-sized JPEGs in assets/img/gallery/ and list them here.
   Keep them under about 300 KB each and strip the camera metadata
   first -- phone photos carry GPS coordinates.

   Keep the official title; `titleKo` is an optional Korean subtitle.
   Supply date, place and photo alt (also the caption) in both languages.
   --------------------------------------------------------------- */

const GALLERY = [
  {
    title: "The 10th International Conference on ICT for Smart Health",
    date: { en: "December 2026", ko: "2026년 12월" },
    place: {
      en: "Hotel Elcient Kyoto Hachijoguchi, Kyoto, Japan",
      ko: "일본 교토 호텔 엘시엔트 교토 하치조구치",
    },
    photos: [
      {
        src: "assets/img/gallery/ict4shealth-2026-1.jpg",
        alt: {
          en: "Lab members on a temple terrace overlooking Kyoto during ICT4sHealth 2026",
          ko: "ICT4sHealth 2026 기간 중 교토 시내가 내려다보이는 사찰 전망대에 선 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ict4shealth-2026-2.jpg",
        alt: {
          en: "Lab members on the stone steps in front of a vermilion shrine gate in Kyoto",
          ko: "교토의 붉은 신사 문 앞 돌계단에 선 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ict4shealth-2026-3.jpg",
        alt: {
          en: "Lab members posing beneath a Mario statue during the conference trip to Kyoto",
          ko: "교토에서 마리오 조형물 아래 모인 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ict4shealth-2026-4.jpg",
        alt: {
          en: "Lab members walking down a quiet street in Kyoto at night",
          ko: "교토의 한적한 밤거리를 걷는 연구실 구성원들",
        },
      },
    ],
  },
  {
    title: "The 23rd IFAC World Congress",
    date: { en: "August 2026", ko: "2026년 8월" },
    place: { en: "Busan, Republic of Korea", ko: "대한민국 부산" },
    photos: [
      {
        src: "assets/img/gallery/ifac-2026-1.jpg",
        alt: {
          en: "Lab members at the IFAC 2026 World Congress sign in Busan",
          ko: "부산 IFAC 2026 조형물 앞에 선 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ifac-2026-2.jpg",
        alt: {
          en: "Lab members at the IFAC 2026 photo wall",
          ko: "IFAC 2026 포토월에서 기념사진을 찍는 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ifac-2026-3.jpg",
        alt: {
          en: "Banners from the first four IFAC World Congresses on display in Busan",
          ko: "부산 대회장에 전시된 제1~4회 IFAC 세계학술대회 배너",
        },
      },
    ],
  },
  {
    title: "The 6th Engineering in Biomedical and Rehabilitation & Home Conference",
    date: { en: "June 2024", ko: "2024년 6월" },
    place: {
      en: "Hotel Mystays Ochanomizu Conference Center, Tokyo, Japan",
      ko: "일본 도쿄 호텔 마이스테이스 오차노미즈 컨퍼런스 센터",
    },
    photos: [
      {
        src: "assets/img/gallery/ebrc-home-2024-1.jpg",
        alt: {
          en: "Lab members holding the EBRC&HOME 2024 banner in Tokyo",
          ko: "도쿄에서 EBRC&HOME 2024 현수막을 든 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ebrc-home-2024-3.jpg",
        alt: {
          en: "Best Poster Paper Award certificate for Dong Hee Seo, Jin Woong Lee and Seok Young Lee at EBRC 2024 in Tokyo",
          ko: "도쿄 EBRC 2024에서 서동희·이진웅·이석영이 받은 최우수 포스터 논문상 상장",
        },
      },
      {
        src: "assets/img/gallery/ebrc-home-2024-2.jpg",
        alt: {
          en: "A lab member outside Shimbashi Station in Tokyo during the conference",
          ko: "학회 기간 중 도쿄 신바시역 앞에 선 연구실 구성원",
        },
      },
    ],
  },
  {
    title: "The 7th International Conference on ICT for Smart Health & Home",
    date: { en: "December 2023", ko: "2023년 12월" },
    place: { en: "Grand Tourane Hotel, Da Nang, Vietnam", ko: "베트남 다낭 그랜드 투란 호텔" },
    photos: [
      {
        src: "assets/img/gallery/ict4shealth-2023-1.jpg",
        alt: {
          en: "Lab members outside the ICT4sHealth&Home 2023 venue in Da Nang",
          ko: "다낭 ICT4sHealth&Home 2023 행사장 앞에 선 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/ict4shealth-2023-2.jpg",
        alt: {
          en: "Lab members at a night market in Da Nang during the conference",
          ko: "학회 기간 중 다낭 야시장을 찾은 연구실 구성원들",
        },
      },
    ],
  },
  {
    title: "Conference on Information and Control Systems",
    titleKo: "2022년도 정보 및 제어 학술대회",
    date: { en: "October 2022", ko: "2022년 10월" },
    place: { en: "Alpensia Convention Center, Pyeongchang", ko: "평창 알펜시아 컨벤션센터" },
    photos: [
      {
        src: "assets/img/gallery/cics-2022-1.jpg",
        alt: {
          en: "Lab members outside the conference venue in Pyeongchang",
          ko: "평창 학술대회장 앞에 선 연구실 구성원들",
        },
      },
      {
        src: "assets/img/gallery/cics-2022-3.jpg",
        alt: {
          en: "The Young Researcher Award certificate from the Information and Control Section",
          ko: "대한전기학회 정보 및 제어부문 신진연구자상 상패",
        },
      },
      {
        src: "assets/img/gallery/cics-2022-2.jpg",
        alt: {
          en: "Award recipients at the Information and Control Section general meeting",
          ko: "대한전기학회 정보 및 제어부문 정기총회 수상자들",
        },
      },
    ],
  },
];
