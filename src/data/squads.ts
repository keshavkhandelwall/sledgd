export interface Player {
  name: string;
  shortName: string;
  role: "BAT" | "WK" | "ALL" | "BOWL";
  isCaptain?: boolean;
  isWK?: boolean;
  localImg: string;
  espnId: number;
}

export interface Squad {
  [category: string]: Player[] | string[] | undefined;
}

const local = (name: string) => {
  const formatted = name.toLowerCase().replace(/\s+/g, "_").replace(/'/g, "");
  return `/images/${formatted}/${formatted}`;
};
export const SQUADS: Record<string, Squad> = {
  // ── INDIA ─────────────────────────────────────────────────────
  india: {
    OPENERS: [
      { name: "Abhishek Sharma", shortName: "A. Sharma", role: "BAT", localImg: local("abhishek sharma"), espnId: 1151271 },
      { name: "Sanju Samson", shortName: "S.Samson", role: "WK", localImg: local("sanju samson"), espnId: 1151254 },
    ],
    "MIDDLE ORDER": [
      { name: "Ishan Kishan", shortName: "I. Kishan", role: "BAT", isWK: true, localImg: local("ishan kishann"), espnId: 1028457 },
      { name: "Suryakumar Yadav", shortName: "S. Yadav", role: "BAT", isCaptain: true, localImg: local("suryakumar yadav"), espnId: 480683 },
      { name: "Tilak Verma", shortName: "T. Verma", role: "BAT", localImg: local("tilak verma"), espnId: 1215162 },
    ],
    "ALL-ROUNDERS": [
      { name: "Hardik Pandya", shortName: "H. Pandya", role: "ALL", localImg: local("hardik pandya"), espnId: 625371 },
      { name: "Shivam Dubey", shortName: "S. Dube", role: "ALL", localImg: local("shivam dubey"), espnId: 1112921 },
      { name: "Axar Patel", shortName: "A.Patel", role: "ALL", localImg: local("axar patel"), espnId: 555004 },
    ],
    BOWLERS: [
      { name: "Jasprit Bumrah", shortName: "J. Bumrah", role: "BOWL", localImg: local("jasprit bumrah"), espnId: 625383 },
      { name: "Varun Chakraravarthy", shortName: "Varun C.", role: "BOWL", localImg: local("varun chakaravarthy"), espnId: 556509 },
      { name: "Arshdeep Singh", shortName: "A. Singh", role: "BOWL", localImg: local("arshdeep singh"), espnId: 1151266 },
    ],
  },

  // ── PAKISTAN ──────────────────────────────────────────────────
  pakistan: {
    OPENERS: [
      { name: "Saim Ayub", shortName: "S. Ayub", role: "BAT", localImg: local("saim ayub"), espnId: 1444014 },
      { name: "Babar Azam", shortName: "B. Azam", role: "BAT", localImg: local("babar azam"), espnId: 348144 },
    ],
    "MIDDLE ORDER": [
      { name: "Fakhar Zaman", shortName: "F. Zaman", role: "BAT", localImg: local("fakhar zaman"), espnId: 792609 },
      { name: "Salman Ali Agha", shortName: "S. Ali Agha", role: "ALL", isCaptain: true, localImg: local("salman ali agha"), espnId: 571158 },
      { name: "Usman Khan", shortName: "U. Khan", role: "BAT", localImg: local("usman khan"), espnId: 1133333 },
    ],
    "ALL-ROUNDERS": [
      { name: "Shadab Khan", shortName: "S. Khan", role: "ALL", localImg: local("shadab khan"), espnId: 792622 },
      { name: "Mohammad Nawaz", shortName: "M. Nawaz", role: "ALL", localImg: local("mohammad nawaz"), espnId: 348148 },
      { name: "Faheem Ashraf", shortName: "F. Ashraf", role: "ALL", localImg: local("faheem ashraf"), espnId: 681117 },
    ],
    BOWLERS: [
      { name: "Shaheen Shah Afridi", shortName: "S. Afridi", role: "BOWL", localImg: local("shaheen shah afridi"), espnId: 1151235 },
      { name: "Naseem Shah", shortName: "N. Shah", role: "BOWL", localImg: local("naseem shah"), espnId: 1444020 },
      { name: "Abrar Ahmed", shortName: "A. Ahmed", role: "BOWL", localImg: local("abrar ahmed"), espnId: 1121234 },
    ],
  },

  // ── SOUTH AFRICA ──────────────────────────────────────────────
  "south africa": {
    OPENERS: [
      { name: "Quinton de Kock", shortName: "Q. de Kock", role: "WK", isWK: true, localImg: local("quinton de kock"), espnId: 480979 },
      { name: "Aiden Markram", shortName: "A. Markram", role: "BAT", isCaptain: true, localImg: local("aiden markram"), espnId: 656506 },
    ],
    "MIDDLE ORDER": [
      { name: "Ryan Rickelton", shortName: "R. Rickelton", role: "BAT", localImg: local("ryan rickelton"), espnId: 538446 },
      { name: "David Miller", shortName: "D. Miller", role: "BAT", localImg: local("david miller"), espnId: 260928 },
      { name: "Dewald Brevis", shortName: "D. Brevis", role: "BAT", localImg: local("dewald brevis"), espnId: 1292123 },
    ],
    "ALL-ROUNDERS": [
      { name: "Tristan Stubbs", shortName: "T. Stubbs", role: "BAT", localImg: local("tristan stubbs"), espnId: 1181234 },
      { name: "Marco Jansen", shortName: "M. Jansen", role: "ALL", localImg: local("marco jansen"), espnId: 696415 },
      { name: "Corbin Bosch", shortName: "C.Bosch", role: "ALL", localImg: local("corbin bosch"), espnId: 486246 },
    ],
    BOWLERS: [
      { name: "Kagiso Rabada", shortName: "K. Rabada", role: "BOWL", localImg: local("kagiso rabada"), espnId: 715720 },
      { name: "Lungi Ngidi", shortName: "L.Ngidi", role: "BOWL", localImg: local("lungi ngidi"), espnId: 481975 },
      { name: "Keshav Maharaj", shortName: "K. Maharaj", role: "BOWL", localImg: local("keshav maharaj"), espnId: 461414 },
    ],
  },

  // ── AFGHANISTAN ───────────────────────────────────────────────
  afghanistan: {
    OPENERS: [
      { name: "Rahmanullah Gurbaz", shortName: "R. Gurbaz", role: "WK", isWK: true, localImg: local("rahmanullah gurbaz"), espnId: 1326172 },
      { name: "Ibrahim Zadran", shortName: "I. Zadran", role: "BAT", localImg: local("ibrahim zadran"), espnId: 1326170 },
    ],
    "MIDDLE ORDER": [
      { name: "Sediqullah Atal", shortName: "S. Atal", role: "BAT", localImg: local("sediqullah atal"), espnId: 112233 },
      { name: "Darwish Rasooli", shortName: "D. Rasooli", role: "BAT", localImg: local("darwish rasooli"), espnId: 123456 },
      { name: "Gulbadin Naib", shortName: "G. Naib", role: "ALL", localImg: local("gulbadin naib"), espnId: 604303 },
    ],
    "ALL-ROUNDERS": [
      { name: "Mohammad Nabi", shortName: "M. Nabi", role: "ALL", localImg: local("mohammad nabi"), espnId: 216263 },
      { name: "Azmatullah Omarzai", shortName: "A. Omarzai", role: "ALL", localImg: local("azmatullah omarzai"), espnId: 1326155 },
      { name: "Rashid Khan", shortName: "R. Khan", role: "BOWL", isCaptain: true, localImg: local("rashid khan"), espnId: 793463 },
    ],
    BOWLERS: [
      { name: "Fazalhaq Farooqi", shortName: "F. Farooqi", role: "BOWL", localImg: local("fazalhaq farooqi"), espnId: 1326162 },
      { name: "Naveen Ul Haq", shortName: "Naveen", role: "BOWL", localImg: local("naveen ul haq"), espnId: 1151240 },
      { name: "Noor Ahmad", shortName: "N. Ahmad", role: "BOWL", localImg: local("noor ahmad"), espnId: 1191234 },
    ],
  },

  // ── USA ───────────────────────────────────────────────────────
  usa: {
    OPENERS: [
      { name: "Monank Patel", shortName: "M. Patel", role: "WK", isCaptain: true, isWK: true, localImg: local("monank patel"), espnId: 1151234 },
      { name: "Andries Gous", shortName: "A. Gous", role: "BAT", localImg: local("andries gous"), espnId: 481234 },
    ],
    "MIDDLE ORDER": [
      { name: "Shehan Jayasuriya", shortName: "S. Jayasuriya", role: "BAT", localImg: local("shehan jayasuriya"), espnId: 321234 },
      { name: "Milind Kumar", shortName: "M. Kumar", role: "BAT", localImg: local("milind kumar"), espnId: 541234 },
      { name: "Sanjay Krishnamurthi", shortName: "S. Krishna", role: "BAT", localImg: local("sanjay krishnamurthi"), espnId: 121234 },
    ],
    "ALL-ROUNDERS": [
      { name: "Harmeet Singh", shortName: "H. Singh", role: "ALL", localImg: local("harmeet singh"), espnId: 561234 },
      { name: "Shadley Van Schalkwyk", shortName: "S. Schalkwyk", role: "ALL", localImg: local("shadley van schalkwyk"), espnId: 341234 },
      { name: "Nosthush Kenjige", shortName: "N. Kenjige", role: "ALL", localImg: local("nosthush kenjige"), espnId: 111234 },
    ],
    BOWLERS: [
      { name: "Saurabh Netravalkar", shortName: "S. Netravalkar", role: "BOWL", localImg: local("saurabh netravalkar"), espnId: 451234 },
      { name: "Ali Khan", shortName: "A. Khan", role: "BOWL", localImg: local("ali khan"), espnId: 781234 },
      { name: "Mohammad Mohsin", shortName: "M. Mohsin", role: "BOWL", localImg: local("mohammad mohsin"), espnId: 991234 },
    ],
  },

  // ── NEPAL ─────────────────────────────────────────────────────
  nepal: {
    OPENERS: [
      { name: "Kushal Bhurtel", shortName: "K. Bhurtel", role: "BAT", localImg: local("kushal bhurtel"), espnId: 111111 },
      { name: "Aasif Sheikh", shortName: "A. Sheikh", role: "WK", isWK: true, localImg: local("aasif sheikh"), espnId: 222222 },
    ],
    "MIDDLE ORDER": [
      { name: "Rohit Paudel", shortName: "R. Paudel", role: "BAT", isCaptain: true, localImg: local("rohit paudel"), espnId: 333333 },
      { name: "Sundeep Jora", shortName: "S. Jora", role: "BAT", localImg: local("sundeep jora"), espnId: 444444 },
      { name: "Aarif Sheikh", shortName: "A. Sheikh", role: "BAT", localImg: local("aarif sheikh"), espnId: 555555 },
    ],
    "ALL-ROUNDERS": [
      { name: "Dipendra Singh Airee", shortName: "D. Airee", role: "ALL", localImg: local("dipendra singh airee"), espnId: 666666 },
      { name: "Sompal Kami", shortName: "S. Kami", role: "ALL", localImg: local("sompal kami"), espnId: 777777 },
      { name: "Gulshan Jha", shortName: "G. Jha", role: "ALL", localImg: local("gulshan jha"), espnId: 888888 },
    ],
    BOWLERS: [
      { name: "Sandeep Lamichhane", shortName: "S. Lamichhane", role: "BOWL", localImg: local("sandeep lamichhane"), espnId: 999999 },
      { name: "Karan KC", shortName: "K. KC", role: "BOWL", localImg: local("karan kc"), espnId: 101010 },
      { name: "Lalit Rajbanshi", shortName: "L. Rajbanshi", role: "BOWL", localImg: local("lalit rajbanshi"), espnId: 121212 },
    ],
  },

  // ── AUSTRALIA ─────────────────────────────────────────────────
  australia: {
    OPENERS: [
      { name: "Travis Head", shortName: "T. Head", role: "BAT", localImg: local("travis head"), espnId: 290728 },
      { name: "Josh Inglis", shortName: "J. Inglis", role: "WK", isWK: true, localImg: local("josh inglis"), espnId: 604344 },
    ],
    "MIDDLE ORDER": [
      { name: "Steve Smith", shortName: "S. Smith", role: "BAT", localImg: local("steve smith"), espnId: 267192 },
      { name: "Glenn Maxwell", shortName: "G. Maxwell", role: "ALL", localImg: local("glenn maxwell"), espnId: 272780 },
      { name: "Tim David", shortName: "T. David", role: "BAT", localImg: local("tim david"), espnId: 1151258 },
    ],
    "ALL-ROUNDERS": [
      { name: "Mitchell Marsh", shortName: "M. Marsh", role: "ALL", isCaptain: true, localImg: local("mitch marsh"), espnId: 272452 },
      { name: "Marcus Stoinis", shortName: "M. Stoinis", role: "ALL", localImg: local("marcus stoinis"), espnId: 434176 },
      { name: "Cameron Green", shortName: "C. Green", role: "ALL", localImg: local("cameron green"), espnId: 1076713 },
    ],
    BOWLERS: [
      { name: "Adam Zampa", shortName: "A. Zampa", role: "BOWL", localImg: local("adam zampa"), espnId: 430246 },
      { name: "Nathan Ellis", shortName: "N. Ellis", role: "BOWL", localImg: local("nathan ellis"), espnId: 1151246 },
      { name: "Xavier Bartlett", shortName: "X. Bartlett", role: "BOWL", localImg: local("xavier bartlett"), espnId: 1123456 },
    ],
  },

  // ── ENGLAND ───────────────────────────────────────────────────
  england: {
    OPENERS: [
      { name: "Jos Buttler", shortName: "J. Buttler", role: "WK", isWK: true, localImg: local("jos buttler"), espnId: 308967 },
      { name: "Phil Salt", shortName: "P. Salt", role: "BAT", localImg: local("phil salt"), espnId: 1155771 },
    ],
    "MIDDLE ORDER": [
      { name: "Harry Brook", shortName: "H. Brook", role: "BAT", isCaptain: true, localImg: local("harry brook"), espnId: 1154162 },
      { name: "Will Jacks", shortName: "W. Jacks", role: "BAT", localImg: local("will jacks"), espnId: 1151255 },
      { name: "Ben Duckett", shortName: "B. Duckett", role: "BAT", localImg: local("ben duckett"), espnId: 592839 },
    ],
    "ALL-ROUNDERS": [
      { name: "Sam Curran", shortName: "S. Curran", role: "ALL", localImg: local("sam curran"), espnId: 1151255 },
      { name: "Liam Dawson", shortName: "L. Dawson", role: "ALL", localImg: local("liam dawson"), espnId: 234292 },
      { name: "Jacob Bethell", shortName: "J. Bethell", role: "ALL", localImg: local("jacob bethell"), espnId: 1234567 },
    ],
    BOWLERS: [
      { name: "Adil Rashid", shortName: "A. Rashid", role: "BOWL", localImg: local("adil rashid"), espnId: 229798 },
      { name: "Jofra Archer", shortName: "J. Archer", role: "BOWL", localImg: local("jofra archer"), espnId: 972260 },
      { name: "Rehan Ahmed", shortName: "R. Ahmed", role: "BOWL", localImg: local("rehan ahmed"), espnId: 1326168 },
    ],
  },

  // ── SRI LANKA ─────────────────────────────────────────────────
  "sri lanka": {
    OPENERS: [
      { name: "Pathum Nissanka", shortName: "P. Nissanka", role: "BAT", localImg: local("pathum nissanka"), espnId: 1151268 },
      { name: "Kusal Mendis", shortName: "K. Mendis", role: "WK", isWK: true, localImg: local("kusal mendis"), espnId: 476967 },
    ],
    "MIDDLE ORDER": [
      { name: "Charith Asalanka", shortName: "C. Asalanka", role: "BAT", localImg: local("charith asalanka"), espnId: 1151253 },
      { name: "Kamindu Mendis", shortName: "K. Mendis", role: "BAT", localImg: local("kamindu mendis"), espnId: 1151254 },
      { name: "Kusal Janith Perera", shortName: "K. Perera", role: "BAT", localImg: local("kusal janith perera"), espnId: 300506 },
    ],
    "ALL-ROUNDERS": [
      { name: "Dasun Shanaka", shortName: "D. Shanaka", role: "ALL", isCaptain: true, localImg: local("dasun shanaka"), espnId: 604345 },
      { name: "Wanindu Hasaranga", shortName: "W. Hasaranga", role: "ALL", localImg: local("wanindu hasaranga"), espnId: 1151242 },
      { name: "Dunith Wellalage", shortName: "D. Wellalage", role: "ALL", localImg: local("dunith wellalage"), espnId: 1326175 },
    ],
    BOWLERS: [
      { name: "Maheesh Theekshana", shortName: "M. Theekshana", role: "BOWL", localImg: local("maheesh theekshana"), espnId: 1326175 },
      { name: "Dushmantha Chameera", shortName: "D. Chameera", role: "BOWL", localImg: local("dushmantha chameera"), espnId: 476955 },
      { name: "Dilshan Madushanka", shortName: "D. Madushanka", role: "BOWL", localImg: local("dilshan madushanka"), espnId: 1444015 },
    ],
  },

  // ── BANGLADESH ────────────────────────────────────────────────
  bangladesh: {
    OPENERS: [
      { name: "Litton Das", shortName: "L. Das", role: "WK", isCaptain: true, isWK: true, localImg: local("litton das"), espnId: 604359 },
      { name: "Tanzid Hasan", shortName: "T. Hasan", role: "BAT", localImg: local("tanzid hasan"), espnId: 1444010 },
    ],
    "MIDDLE ORDER": [
      { name: "Tawhid Hridoy", shortName: "T. Hridoy", role: "BAT", localImg: local("towhid hridoy"), espnId: 1444011 },
      { name: "Shakib Al Hasan", shortName: "S. Al Hasan", role: "ALL", localImg: local("shakib al hasan"), espnId: 56143 },
      { name: "Shamim Hossain", shortName: "S. Hossain", role: "BAT", localImg: local("shamim hossain"), espnId: 1151270 },
    ],
    "ALL-ROUNDERS": [
      { name: "Shak Mahedi Hasan", shortName: "Mahedi", role: "ALL", localImg: local("shak mahedi hasan"), espnId: 1151241 },
      { name: "Rishad Hossain", shortName: "R. Hossain", role: "ALL", localImg: local("rishad hossain"), espnId: 1444013 },
      { name: "Mustafizur Rahman", shortName: "M. Rahman", role: "BOWL", localImg: local("mustafizur rahman"), espnId: 631984 },
    ],
    BOWLERS: [
      { name: "Taskin Ahmed", shortName: "T. Ahmed", role: "BOWL", localImg: local("taskin ahmed"), espnId: 555048 },
      { name: "Tanzim Hasan Sakib", shortName: "Tanzim", role: "BOWL", localImg: local("tanzim hasan sakib"), espnId: 1234567 },
      { name: "Shoriful Islam", shortName: "Shoriful", role: "BOWL", localImg: local("shoriful islam"), espnId: 1151239 },
    ],
  },

  // ── WEST INDIES ───────────────────────────────────────────────
  "west indies": {
    OPENERS: [
      { name: "Brandon King", shortName: "B. King", role: "BAT", localImg: local("brandon king"), espnId: 1151250 },
      { name: "Johnson Charles", shortName: "J. Charles", role: "BAT", localImg: local("johnson charles"), espnId: 330744 },
    ],
    "MIDDLE ORDER": [
      { name: "Shai Hope", shortName: "S. Hope", role: "WK", isCaptain: true, isWK: true, localImg: local("shai hope"), espnId: 581734 },
      { name: "Nicholas Pooran", shortName: "N. Pooran", role: "WK", localImg: local("nicholas pooran"), espnId: 792610 },
      { name: "Rovman Powell", shortName: "R. Powell", role: "BAT", localImg: local("rovman powell"), espnId: 792613 },
    ],
    "ALL-ROUNDERS": [
      { name: "Andre Russell", shortName: "A. Russell", role: "ALL", localImg: local("andre russell"), espnId: 256492 },
      { name: "Jason Holder", shortName: "J. Holder", role: "ALL", localImg: local("jason holder"), espnId: 481979 },
      { name: "Romario Shepherd", shortName: "R. Shepherd", role: "ALL", localImg: local("romario shepherd"), espnId: 1151274 },
    ],
    BOWLERS: [
      { name: "Akeal Hosein", shortName: "A. Hosein", role: "BOWL", localImg: local("akeal hosein"), espnId: 1151238 },
      { name: "Alzarri Joseph", shortName: "A. Joseph", role: "BOWL", localImg: local("alzarri joseph"), espnId: 880864 },
      { name: "Gudakesh Motie", shortName: "G. Motie", role: "BOWL", localImg: local("gudakesh motie"), espnId: 1326159 },
    ],
  },

  // ── ZIMBABWE ──────────────────────────────────────────────────
  zimbabwe: {
    OPENERS: [
      { name: "Tadiwanashe Marumani", shortName: "T. Marumani", role: "BAT", localImg: local("tadiwanashe marumani"), espnId: 123456 },
      { name: "Brian Bennett", shortName: "B. Bennett", role: "BAT", localImg: local("brian bennett"), espnId: 121212 },
    ],
    "MIDDLE ORDER": [
      { name: "Dion Myers", shortName: "D. Myers", role: "BAT", localImg: local("dion myers"), espnId: 1151256 },
      { name: "Sikandar Raza", shortName: "S. Raza", role: "ALL", isCaptain: true, localImg: local("sikandar raza"), espnId: 299572 },
      { name: "Clive Madande", shortName: "C. Madande", role: "WK", isWK: true, localImg: local("clive madande"), espnId: 1326164 },
    ],
    "ALL-ROUNDERS": [
      { name: "Ryan Burl", shortName: "R. Burl", role: "ALL", localImg: local("ryan burl"), espnId: 495956 },
      { name: "Bradley Evans", shortName: "B. Evans", role: "ALL", localImg: local("bradley evans"), espnId: 1151257 },
      { name: "Wellington Masakadza", shortName: "W. Masakadza", role: "ALL", localImg: local("wellington masakadza"), espnId: 556501 },
    ],
    BOWLERS: [
      { name: "Blessing Muzarabani", shortName: "B. Muzarabani", role: "BOWL", localImg: local("blessing muzarabani"), espnId: 1121234 },
      { name: "Richard Ngarava", shortName: "R. Ngarava", role: "BOWL", localImg: local("richard ngarava"), espnId: 1151236 },
      { name: "Graeme Cremer", shortName: "G. Cremer", role: "BOWL", localImg: local("graeme cremer"), espnId: 55431 },
    ],
  },

  // ── NETHERLANDS ───────────────────────────────────────────────
  netherlands: {
    OPENERS: [
      { name: "Max O'Dowd", shortName: "M. O'Dowd", role: "BAT", localImg: local("max odowd"), espnId: 1151245 },
      { name: "Michael Levitt", shortName: "M. Levitt", role: "BAT", localImg: local("michael levitt"), espnId: 1234567 },
    ],
    "MIDDLE ORDER": [
      { name: "Scott Edwards", shortName: "S. Edwards", role: "WK", isCaptain: true, isWK: true, localImg: local("scott edwards"), espnId: 1151242 },
      { name: "Colin Ackermann", shortName: "C. Ackermann", role: "BAT", localImg: local("colin ackermann"), espnId: 486246 },
      { name: "Bas de Leede", shortName: "B. de Leede", role: "ALL", localImg: local("bas de leede"), espnId: 1151244 },
    ],
    "ALL-ROUNDERS": [
      { name: "Roelof van der Merwe", shortName: "Roelof", role: "ALL", localImg: local("roelof van der merwe"), espnId: 263172 },
      { name: "Logan van Beek", shortName: "L. van Beek", role: "ALL", localImg: local("logan van beek"), espnId: 486248 },
      { name: "Saqib Zulfiqar", shortName: "S. Zulfiqar", role: "ALL", localImg: local("saqib zulfiqar"), espnId: 1151243 },
    ],
    BOWLERS: [
      { name: "Paul van Meekeren", shortName: "Paul", role: "BOWL", localImg: local("paul van meekeren"), espnId: 486249 },
      { name: "Fred Klaassen", shortName: "Fred", role: "BOWL", localImg: local("fred klaassen"), espnId: 1151247 },
      { name: "Aryan Dutt", shortName: "A. Dutt", role: "BOWL", localImg: local("aryan dutt"), espnId: 1234568 },
    ],
  },

  // ── IRELAND ───────────────────────────────────────────────────
  ireland: {
    OPENERS: [
      { name: "Ross Adair", shortName: "R. Adair", role: "BAT", localImg: local("ross adair"), espnId: 1151234 },
      { name: "Lorcan Tucker", shortName: "L. Tucker", role: "WK", isWK: true, localImg: local("lorcan tucker"), espnId: 1151235 },
    ],
    "MIDDLE ORDER": [
      { name: "Harry Tector", shortName: "H. Tector", role: "BAT", localImg: local("harry tector"), espnId: 1151236 },
      { name: "Curtis Campher", shortName: "C. Campher", role: "ALL", localImg: local("curtis campher"), espnId: 1151237 },
      { name: "George Dockrell", shortName: "G. Dockrell", role: "ALL", localImg: local("george dockrell"), espnId: 481234 },
    ],
    "ALL-ROUNDERS": [
      { name: "Mark Adair", shortName: "M. Adair", role: "ALL", localImg: local("mark adair"), espnId: 561234 },
      { name: "Gareth Delany", shortName: "G. Delany", role: "ALL", localImg: local("gareth delany"), espnId: 781234 },
      { name: "Barry McCarthy", shortName: "B. McCarthy", role: "BOWL", localImg: local("barry mccarthy"), espnId: 901234 },
    ],
    BOWLERS: [
      { name: "Josh Little", shortName: "J. Little", role: "BOWL", localImg: local("josh little"), espnId: 101234 },
      { name: "Craig Young", shortName: "C. Young", role: "BOWL", localImg: local("craig young"), espnId: 112234 },
      { name: "Ben White", shortName: "B. White", role: "BOWL", localImg: local("ben white"), espnId: 132234 },
    ],
  },
    // ── CHENNAI SUPER KINGS ───────────────────────────────────
    "chennai super kings": {
      OPENERS: [
        { name: "Ruturaj Gaikwad", shortName: "R. Gaikwad", role: "BAT", isCaptain: true, localImg: local("ruturaj gaikwad"), espnId: 1175438 },
        { name: "Sanju Samson", shortName: "S. Samson", role: "WK", isWK: true, localImg: local("sanju samson"), espnId: 422108 },
        { name: "Ayush Mhatre", shortName: "A. Mhatre", role: "BAT", localImg: local("ayush mhatre"), espnId: 1434567 },
      ],
      "MIDDLE ORDER": [
        { name: "MS Dhoni", shortName: "MS Dhoni", role: "WK", isWK: true, localImg: local("ms dhoni"), espnId: 28081 },
        { name: "Shivam Dube", shortName: "S. Dube", role: "ALL", localImg: local("shivam dube"), espnId: 1148968 },
        { name: "Sarfaraz Khan", shortName: "S. Khan", role: "BAT", localImg: local("sarfaraz khan"), espnId: 714222 },
        { name: "Dewald Brevis", shortName: "D. Brevis", role: "BAT", localImg: local("dewald brevis"), espnId: 1300234 },
      ],
      "ALL-ROUNDERS": [
        { name: "Jamie Overton", shortName: "J. Overton", role: "ALL", localImg: local("jamie overton"), espnId: 614085 },
        { name: "Shreyas Gopal", shortName: "S. Gopal", role: "ALL", localImg: local("shreyas gopal"), espnId: 559240 },
        { name: "Prashant Veer", shortName: "P. Veer", role: "ALL", localImg: local("prashant veer"), espnId: 1434569 },
      ],
      BOWLERS: [
        { name: "Noor Ahmad", shortName: "N. Ahmad", role: "BOWL", localImg: local("noor ahmad"), espnId: 1300235 },
        { name: "Khaleel Ahmed", shortName: "K. Ahmed", role: "BOWL", localImg: local("khaleel ahmed"), espnId: 1175445 },
        { name: "Nathan Ellis", shortName: "N. Ellis", role: "BOWL", localImg: local("nathan ellis"), espnId: 1175446 },
        { name: "Mukesh Choudhary", shortName: "M. Choudhary", role: "BOWL", localImg: local("mukesh choudhary"), espnId: 1209991 },
        { name: "Anshul Kamboj", shortName: "A. Kamboj", role: "BOWL", localImg: local("anshul kamboj"), espnId: 1209990 },
      ],
      RESERVE: [
        { name: "Matt Henry", shortName: "M. Henry", role: "BOWL", localImg: local("matt henry"), espnId: 578778 },
        { name: "Zak Foulkes", shortName: "Z. Foulkes", role: "BOWL", localImg: local("zak foulkes"), espnId: 1300236 },
      ],
      IMPACT: ["Sanju Samson", "Shivam Dube", "Noor Ahmad", "Nathan Ellis"],
    },
  
    // ── MUMBAI INDIANS ────────────────────────────────────────
    "mumbai indians": {
      OPENERS: [
        { name: "Rohit Sharma", shortName: "Rohit", role: "BAT", localImg: local("rohit sharma"), espnId: 34102 },
        { name: "Quinton de Kock", shortName: "Q. de Kock", role: "WK", isWK: true, localImg: local("quinton de kock"), espnId: 600498 },
        { name: "Tilak Varma", shortName: "T. Varma", role: "BAT", localImg: local("tilak varma"), espnId: 1434359 },
      ],
      "MIDDLE ORDER": [
        { name: "Suryakumar Yadav", shortName: "SKY", role: "BAT", localImg: local("suryakumar yadav"), espnId: 1207645 },
        { name: "Hardik Pandya", shortName: "H. Pandya", role: "ALL", isCaptain: true, localImg: local("hardik pandya"), espnId: 625371 },
        { name: "Ishan Kishan", shortName: "I. Kishan", role: "WK", isWK: true, localImg: local("ishan kishan"), espnId: 1151232 },
        { name: "Will Jacks", shortName: "W. Jacks", role: "BAT", localImg: local("will jacks"), espnId: 1151255 },
      ],
      "ALL-ROUNDERS": [
        { name: "Mitchell Santner", shortName: "M. Santner", role: "ALL", localImg: local("mitchell santner"), espnId: 559234 },
        { name: "Shardul Thakur", shortName: "S. Thakur", role: "ALL", localImg: local("shardul thakur"), espnId: 475281 },
        { name: "Naman Dhir", shortName: "N. Dhir", role: "ALL", localImg: local("naman dhir"), espnId: 1434574 },
      ],
      BOWLERS: [
        { name: "Jasprit Bumrah", shortName: "Bumrah", role: "BOWL", localImg: local("jasprit bumrah"), espnId: 625383 },
        { name: "Trent Boult", shortName: "T. Boult", role: "BOWL", localImg: local("trent boult"), espnId: 389720 },
        { name: "Deepak Chahar", shortName: "D. Chahar", role: "BOWL", localImg: local("deepak chahar"), espnId: 559239 },
        { name: "Mayank Markande", shortName: "M. Markande", role: "BOWL", localImg: local("mayank markande"), espnId: 1148969 },
      ],
      RESERVE: [
        { name: "Sherfane Rutherford", shortName: "Sherfane", role: "ALL", localImg: local("sherfane rutherford"), espnId: 1151249 },
        { name: "Allah Ghazanfar", shortName: "Allah", role: "BOWL", localImg: local("allah ghazanfar"), espnId: 1300234 },
      ],
      IMPACT: ["Rohit Sharma", "Jasprit Bumrah", "Will Jacks", "Shardul Thakur"],
    },
  
    // ── ROYAL CHALLENGERS BENGALURU ───────────────────────────
    "royal challengers bengaluru": {
      OPENERS: [
        { name: "Virat Kohli", shortName: "Kohli", role: "BAT", localImg: local("virat kohli"), espnId: 253802 },
        { name: "Phil Salt", shortName: "P. Salt", role: "WK", isWK: true, localImg: local("phil salt"), espnId: 1151830 },
        { name: "Devdutt Padikkal", shortName: "D. Padikkal", role: "BAT", localImg: local("devdutt padikkal"), espnId: 1175447 },
      ],
      "MIDDLE ORDER": [
        { name: "Rajat Patidar", shortName: "R. Patidar", role: "BAT", isCaptain: true, localImg: local("rajat patidar"), espnId: 1175448 },
        { name: "Jitesh Sharma", shortName: "J. Sharma", role: "WK", isWK: true, localImg: local("jitesh sharma"), espnId: 1175449 },
        { name: "Venkatesh Iyer", shortName: "V. Iyer", role: "ALL", localImg: local("venkatesh iyer"), espnId: 1175450 },
        { name: "Tim David", shortName: "T. David", role: "BAT", localImg: local("tim david"), espnId: 1300238 },
      ],
      "ALL-ROUNDERS": [
        { name: "Krunal Pandya", shortName: "K. Pandya", role: "ALL", localImg: local("krunal pandya"), espnId: 625384 },
        { name: "Romario Shepherd", shortName: "R. Shepherd", role: "ALL", localImg: local("romario shepherd"), espnId: 1175451 },
        { name: "Jacob Bethell", shortName: "J. Bethell", role: "ALL", localImg: local("jacob bethell"), espnId: 1300239 },
      ],
      BOWLERS: [
        { name: "Josh Hazlewood", shortName: "J. Hazlewood", role: "BOWL", localImg: local("josh hazlewood"), espnId: 311469 },
        { name: "Bhuvneshwar Kumar", shortName: "Bhuvi", role: "BOWL", localImg: local("bhuvneshwar kumar"), espnId: 470937 },
        { name: "Yash Dayal", shortName: "Y. Dayal", role: "BOWL", localImg: local("yash dayal"), espnId: 1209996 },
        { name: "Nuwan Thushara", shortName: "N. Thushara", role: "BOWL", localImg: local("nuwan thushara"), espnId: 1300237 },
      ],
      RESERVE: [
        { name: "Jacob Duffy", shortName: "J. Duffy", role: "BOWL", localImg: local("jacob duffy"), espnId: 1300240 },
        { name: "Suyash Sharma", shortName: "S. Sharma", role: "BOWL", localImg: local("suyash sharma"), espnId: 1209997 },
      ],
      IMPACT: ["Virat Kohli", "Josh Hazlewood", "Tim David", "Krunal Pandya"],
    },
  
    // ── KOLKATA KNIGHT RIDERS ────────────────────────────────
    "kolkata knight riders": {
      OPENERS: [
        { name: "Ajinkya Rahane", shortName: "A. Rahane", role: "BAT", isCaptain: true, localImg: local("ajinkya rahane"), espnId: 277916 },
        { name: "Finn Allen", shortName: "F. Allen", role: "WK", isWK: true, localImg: local("finn allen"), espnId: 1300242 },
        { name: "Angkrish Raghuvanshi", shortName: "A. Raghuvanshi", role: "BAT", localImg: local("angkrish raghuvanshi"), espnId: 1434583 },
      ],
      "MIDDLE ORDER": [
        { name: "Rinku Singh", shortName: "R. Singh", role: "BAT", localImg: local("rinku singh"), espnId: 1158393 },
        { name: "Rahul Tripathi", shortName: "R. Tripathi", role: "BAT", localImg: local("rahul tripathi"), espnId: 559241 },
        { name: "Cameron Green", shortName: "C. Green", role: "ALL", localImg: local("cameron green"), espnId: 1175452 },
        { name: "Rachin Ravindra", shortName: "R. Ravindra", role: "ALL", localImg: local("rachin ravindra"), espnId: 1300243 },
      ],
      "ALL-ROUNDERS": [
        { name: "Sunil Narine", shortName: "S. Narine", role: "ALL", localImg: local("sunil narine"), espnId: 311667 },
        { name: "Mustafizur Rahman", shortName: "M. Rahman", role: "ALL", localImg: local("mustafizur rahman"), espnId: 631984 },
        { name: "Ramandeep Singh", shortName: "R. Singh", role: "ALL", localImg: local("ramandeep singh"), espnId: 1175453 },
      ],
      BOWLERS: [
        { name: "Varun Chakravarthy", shortName: "V. Chakravarthy", role: "BOWL", localImg: local("varun chakravarthy"), espnId: 1270913 },
        { name: "Harshit Rana", shortName: "H. Rana", role: "BOWL", localImg: local("harshit rana"), espnId: 1209999 },
        { name: "Vaibhav Arora", shortName: "V. Arora", role: "BOWL", localImg: local("vaibhav arora"), espnId: 1210000 },
        { name: "Matheesha Pathirana", shortName: "M. Pathirana", role: "BOWL", localImg: local("matheesha pathirana"), espnId: 1300244 },
      ],
      RESERVE: [
        { name: "Umran Malik", shortName: "Umran", role: "BOWL", localImg: local("umran malik"), espnId: 1209999 },
        { name: "Manish Pandey", shortName: "M. Pandey", role: "BAT", localImg: local("manish pandey"), espnId: 255630 },
      ],
      IMPACT: ["Sunil Narine", "Cameron Green", "Varun Chakravarthy", "Matheesha Pathirana"],
    },
  
    // ── SUNRISERS HYDERABAD ──────────────────────────────────
    "sunrisers hyderabad": {
      OPENERS: [
        { name: "Travis Head", shortName: "T. Head", role: "BAT", isCaptain: true, localImg: local("travis head"), espnId: 434986 },
        { name: "Abhishek Sharma", shortName: "A. Sharma", role: "BAT", localImg: local("abhishek sharma"), espnId: 1434351 },
        { name: "Ishan Kishan", shortName: "I. Kishan", role: "WK", isWK: true, localImg: local("ishan kishan"), espnId: 1151232 },
      ],
      "MIDDLE ORDER": [
        { name: "Heinrich Klaasen", shortName: "H. Klaasen", role: "WK", isWK: true, localImg: local("heinrich klaasen"), espnId: 559242 },
        { name: "Nitish Kumar Reddy", shortName: "N. Reddy", role: "ALL", localImg: local("nitish kumar reddy"), espnId: 1434585 },
        { name: "Liam Livingstone", shortName: "L. Livingstone", role: "ALL", localImg: local("liam livingstone"), espnId: 669856 },
        { name: "Kamindu Mendis", shortName: "K. Mendis", role: "ALL", localImg: local("kamindu mendis"), espnId: 1300245 },
      ],
      "ALL-ROUNDERS": [
        { name: "Pat Cummins", shortName: "P. Cummins", role: "ALL", localImg: local("pat cummins"), espnId: 492681 },
        { name: "Washington Sundar", shortName: "W. Sundar", role: "ALL", localImg: local("washington sundar"), espnId: 1175455 },
        { name: "Harshal Patel", shortName: "H. Patel", role: "ALL", localImg: local("harshal patel"), espnId: 559243 },
      ],
      BOWLERS: [
        { name: "Mohammed Shami", shortName: "M. Shami", role: "BOWL", localImg: local("mohammed shami"), espnId: 559244 },
        { name: "Bhuvneshwar Kumar", shortName: "Bhuvi", role: "BOWL", localImg: local("bhuvneshwar kumar"), espnId: 470937 },
        { name: "Adam Zampa", shortName: "A. Zampa", role: "BOWL", localImg: local("adam zampa"), espnId: 432598 },
      ],
      RESERVE: [
        { name: "Rahul Chahar", shortName: "R. Chahar", role: "BOWL", localImg: local("rahul chahar"), espnId: 1175457 },
      ],
      IMPACT: ["Travis Head", "Pat Cummins", "Heinrich Klaasen", "Abhishek Sharma"],
    },
  
    // ── DELHI CAPITALS ───────────────────────────────────────
    "delhi capitals": {
      OPENERS: [
        { name: "David Warner", shortName: "D. Warner", role: "BAT", localImg: local("david warner"), espnId: 219889 },
        { name: "Prithvi Shaw", shortName: "P. Shaw", role: "BAT", localImg: local("prithvi shaw"), espnId: 1070168 },
        { name: "Abishek Porel", shortName: "A. Porel", role: "WK", isWK: true, localImg: local("abishek porel"), espnId: 1434588 },
      ],
      "MIDDLE ORDER": [
        { name: "KL Rahul", shortName: "KL Rahul", role: "WK", isWK: true, localImg: local("kl rahul"), espnId: 422108 },
        { name: "Axar Patel", shortName: "Axar", role: "ALL", isCaptain: true, localImg: local("axar patel"), espnId: 554691 },
        { name: "Tristan Stubbs", shortName: "T. Stubbs", role: "BAT", localImg: local("tristan stubbs"), espnId: 1300247 },
        { name: "David Miller", shortName: "D. Miller", role: "BAT", localImg: local("david miller"), espnId: 311698 },
        { name: "Ben Duckett", shortName: "B. Duckett", role: "BAT", localImg: local("ben duckett"), espnId: 592839 },
      ],
      "ALL-ROUNDERS": [
        { name: "Ashutosh Sharma", shortName: "A. Sharma", role: "ALL", localImg: local("ashutosh sharma"), espnId: 1434589 },
        { name: "Vipraj Nigam", shortName: "V. Nigam", role: "ALL", localImg: local("vipraj nigam"), espnId: 1434590 },
      ],
      BOWLERS: [
        { name: "Mitchell Starc", shortName: "M. Starc", role: "BOWL", localImg: local("mitchell starc"), espnId: 311592 },
        { name: "Kuldeep Yadav", shortName: "Kuldeep", role: "BOWL", localImg: local("kuldeep yadav"), espnId: 559235 },
        { name: "Mukesh Kumar", shortName: "M. Kumar", role: "BOWL", localImg: local("mukesh kumar"), espnId: 1210003 },
        { name: "T. Natarajan", shortName: "Natarajan", role: "BOWL", localImg: local("t natarajan"), espnId: 1070168 },
      ],
      RESERVE: [
        { name: "Karun Nair", shortName: "K. Nair", role: "BAT", localImg: local("karun nair"), espnId: 559247 },
        { name: "Dushmantha Chameera", shortName: "D. Chameera", role: "BOWL", localImg: local("dushmantha chameera"), espnId: 559246 },
      ],
      IMPACT: ["Axar Patel", "Kuldeep Yadav", "KL Rahul", "Mitchell Starc"],
    },
  
    // ── GUJARAT TITANS ───────────────────────────────────────
    "gujarat titans": {
      OPENERS: [
        { name: "Shubman Gill", shortName: "S. Gill", role: "BAT", isCaptain: true, localImg: local("shubman gill"), espnId: 1174287 },
        { name: "Sai Sudharsan", shortName: "S. Sudharsan", role: "BAT", localImg: local("sai sudharsan"), espnId: 1434592 },
      ],
      "MIDDLE ORDER": [
        { name: "Jos Buttler", shortName: "J. Buttler", role: "WK", isWK: true, localImg: local("jos buttler"), espnId: 308967 },
        { name: "Glenn Phillips", shortName: "G. Phillips", role: "WK", isWK: true, localImg: local("glenn phillips"), espnId: 1300249 },
        { name: "Shahrukh Khan", shortName: "S. Khan", role: "BAT", localImg: local("shahrukh khan cricketer"), espnId: 1175458 },
      ],
      "ALL-ROUNDERS": [
        { name: "Washington Sundar", shortName: "W. Sundar", role: "ALL", localImg: local("washington sundar"), espnId: 1175455 },
        { name: "Rahul Tewatia", shortName: "R. Tewatia", role: "ALL", localImg: local("rahul tewatia"), espnId: 559249 },
        { name: "Jason Holder", shortName: "J. Holder", role: "ALL", localImg: local("jason holder"), espnId: 481979 },
      ],
      BOWLERS: [
        { name: "Rashid Khan", shortName: "Rashid", role: "BOWL", localImg: local("rashid khan"), espnId: 793463 },
        { name: "Kagiso Rabada", shortName: "K. Rabada", role: "BOWL", localImg: local("kagiso rabada"), espnId: 669858 },
        { name: "Mohammed Siraj", shortName: "M. Siraj", role: "BOWL", localImg: local("mohammed siraj"), espnId: 1175427 },
      ],
      RESERVE: [
        { name: "Prasidh Krishna", shortName: "P. Krishna", role: "BOWL", localImg: local("prasidh krishna"), espnId: 1175459 },
        { name: "Ishant Sharma", shortName: "I. Sharma", role: "BOWL", localImg: local("ishant sharma"), espnId: 54778 },
      ],
      IMPACT: ["Shubman Gill", "Rashid Khan", "Jos Buttler", "Mohammed Siraj"],
    },
  
    // ── PUNJAB KINGS ─────────────────────────────────────────
    "punjab kings": {
      OPENERS: [
        { name: "Shreyas Iyer", shortName: "S. Iyer", role: "BAT", isCaptain: true, localImg: local("shreyas iyer"), espnId: 716469 },
        { name: "Prabhsimran Singh", shortName: "P. Singh", role: "WK", isWK: true, localImg: local("prabhsimran singh"), espnId: 1175460 },
      ],
      "MIDDLE ORDER": [
        { name: "Nehal Wadhera", shortName: "N. Wadhera", role: "BAT", localImg: local("nehal wadhera"), espnId: 1434594 },
        { name: "Shashank Singh", shortName: "S. Singh", role: "BAT", localImg: local("shashank singh"), espnId: 1434595 },
        { name: "Vishnu Vinod", shortName: "V. Vinod", role: "WK", isWK: true, localImg: local("vishnu vinod"), espnId: 1175461 },
      ],
      "ALL-ROUNDERS": [
        { name: "Marcus Stoinis", shortName: "M. Stoinis", role: "ALL", localImg: local("marcus stoinis"), espnId: 559212 },
        { name: "Marco Jansen", shortName: "M. Jansen", role: "ALL", localImg: local("marco jansen"), espnId: 696415 },
        { name: "Azmatullah Omarzai", shortName: "A. Omarzai", role: "ALL", localImg: local("azmatullah omarzai"), espnId: 1326155 },
      ],
      BOWLERS: [
        { name: "Arshdeep Singh", shortName: "Arshdeep", role: "BOWL", localImg: local("arshdeep singh"), espnId: 1209989 },
        { name: "Yuzvendra Chahal", shortName: "Chahal", role: "BOWL", localImg: local("yuzvendra chahal"), espnId: 433208 },
        { name: "Lockie Ferguson", shortName: "Lockie", role: "BOWL", localImg: local("lockie ferguson"), espnId: 559253 },
      ],
      RESERVE: [
        { name: "Harpreet Brar", shortName: "H. Brar", role: "BOWL", localImg: local("harpreet brar"), espnId: 1175462 },
        { name: "Yash Thakur", shortName: "Yash", role: "BOWL", localImg: local("yash thakur"), espnId: 1434598 },
      ],
      IMPACT: ["Arshdeep Singh", "Marcus Stoinis", "Shreyas Iyer", "Yuzvendra Chahal"],
    },
  
    // ── RAJASTHAN ROYALS ─────────────────────────────────────
    "rajasthan royals": {
      OPENERS: [
        { name: "Yashasvi Jaiswal", shortName: "Y. Jaiswal", role: "BAT", localImg: local("yashasvi jaiswal"), espnId: 1175463 },
        { name: "Dhruv Jurel", shortName: "D. Jurel", role: "WK", isWK: true, localImg: local("dhruv jurel"), espnId: 1434599 },
      ],
      "MIDDLE ORDER": [
        { name: "Riyan Parag", shortName: "R. Parag", role: "ALL", isCaptain: true, localImg: local("riyan parag"), espnId: 1175464 },
        { name: "Shimron Hetmyer", shortName: "S. Hetmyer", role: "BAT", localImg: local("shimron hetmyer"), espnId: 793464 },
        { name: "Nitish Rana", shortName: "N. Rana", role: "BAT", localImg: local("nitish rana"), espnId: 1175465 },
        { name: "Donovan Ferreira", shortName: "D. Ferreira", role: "BAT", localImg: local("donovan ferreira"), espnId: 1300248 },
      ],
      "ALL-ROUNDERS": [
        { name: "Ravindra Jadeja", shortName: "Jadeja", role: "ALL", localImg: local("ravindra jadeja"), espnId: 234675 },
        { name: "Sam Curran", shortName: "S. Curran", role: "ALL", localImg: local("sam curran"), espnId: 650204 },
      ],
      BOWLERS: [
        { name: "Jofra Archer", shortName: "J. Archer", role: "BOWL", localImg: local("jofra archer"), espnId: 669855 },
        { name: "Ravi Bishnoi", shortName: "R. Bishnoi", role: "BOWL", localImg: local("ravi bishnoi"), espnId: 1175441 },
        { name: "Sandeep Sharma", shortName: "S. Sharma", role: "BOWL", localImg: local("sandeep sharma"), espnId: 559252 },
        { name: "Nandre Burger", shortName: "N. Burger", role: "BOWL", localImg: local("nandre burger"), espnId: 559253 },
      ],
      RESERVE: [
        { name: "Adam Milne", shortName: "A. Milne", role: "BOWL", localImg: local("adam milne"), espnId: 459631 },
        { name: "Tushar Deshpande", shortName: "Tushar", role: "BOWL", localImg: local("tushar deshpande"), espnId: 1175467 },
      ],
      IMPACT: ["Yashasvi Jaiswal", "Jofra Archer", "Riyan Parag", "Ravindra Jadeja"],
    },
  
    // ── LUCKNOW SUPER GIANTS ─────────────────────────────────
    "lucknow super giants": {
      OPENERS: [
        { name: "Aiden Markram", shortName: "A. Markram", role: "BAT", localImg: local("aiden markram"), espnId: 823064 },
        { name: "Matthew Breetzke", shortName: "M. Breetzke", role: "BAT", localImg: local("matthew breetzke"), espnId: 1300254 },
      ],
      "MIDDLE ORDER": [
        { name: "Rishabh Pant", shortName: "R. Pant", role: "WK", isCaptain: true, isWK: true, localImg: local("rishabh pant"), espnId: 931581 },
        { name: "Nicholas Pooran", shortName: "N. Pooran", role: "WK", isWK: true, localImg: local("nicholas pooran"), espnId: 800113 },
        { name: "Ayush Badoni", shortName: "A. Badoni", role: "BAT", localImg: local("ayush badoni"), espnId: 1434603 },
        { name: "Abdul Samad", shortName: "A. Samad", role: "ALL", localImg: local("abdul samad"), espnId: 1175468 },
      ],
      "ALL-ROUNDERS": [
        { name: "Wanindu Hasaranga", shortName: "W. Hasaranga", role: "ALL", localImg: local("wanindu hasaranga"), espnId: 1300253 },
        { name: "Shahbaz Ahmed", shortName: "S. Ahmed", role: "ALL", localImg: local("shahbaz ahmed"), espnId: 1175469 },
      ],
      BOWLERS: [
        { name: "Mohammed Shami", shortName: "M. Shami", role: "BOWL", localImg: local("mohammed shami"), espnId: 559244 },
        { name: "Mayank Yadav", shortName: "M. Yadav", role: "BOWL", localImg: local("mayank yadav"), espnId: 1434606 },
        { name: "Anrich Nortje", shortName: "A. Nortje", role: "BOWL", localImg: local("anrich nortje"), espnId: 969828 },
      ],
      RESERVE: [
        { name: "Mitchell Marsh", shortName: "M. Marsh", role: "ALL", localImg: local("mitchell marsh"), espnId: 272450 },
        { name: "Avesh Khan", shortName: "A. Khan", role: "BOWL", localImg: local("avesh khan"), espnId: 1175467 },
      ],
      IMPACT: ["Rishabh Pant", "Mohammed Shami", "Mayank Yadav", "Wanindu Hasaranga"],
    }
};

export function getSquadKey(teamName: string): string {
  const n = teamName.toLowerCase().trim();
  const map: Record<string, string> = {
    ind: "india", india: "india",
    pak: "pakistan", pakistan: "pakistan",
    aus: "australia", australia: "australia",
    eng: "england", england: "england",
    afg: "afghanistan", afghanistan: "afghanistan",
    sa: "south africa", "south africa": "south africa",
    nz: "new zealand", "new zealand": "new zealand",
    wi: "west indies", "west indies": "west indies",
    ban: "bangladesh", bangladesh: "bangladesh",
    sl: "sri lanka", "sri lanka": "sri lanka",
    usa: "usa",
    ire: "ireland", ireland: "ireland",
    zim: "zimbabwe", zimbabwe: "zimbabwe",
    ned: "netherlands", netherlands: "netherlands",
    nep: "nepal", nepal: "nepal",
    mi: "mumbai indians",
    csk: "chennai super kings",
    rcb: "royal challengers bengaluru",
    kkr: "kolkata knight riders",
    srh: "sunrisers hyderabad",
    dc: "delhi capitals",
    pbks: "punjab kings",
    rr: "rajasthan royals",
    gt: "gujarat titans",
    lsg: "lucknow super giants",
  };
  return map[n] || n;
}

// Backward-compatible export used by Share.tsx and other pages
export function getPlayerImg(playerOrFolder: string | Player): string {
  if (!playerOrFolder) return "";
  if (typeof playerOrFolder === "string") {
    // Return base path without extension to allow components to try .avif/.webp
    if (playerOrFolder.startsWith("/")) return playerOrFolder;
    return `/images/${playerOrFolder}/${playerOrFolder}`;
  }
  return `https://a.espncdn.com/i/headshots/cricket/players/full/${playerOrFolder.espnId}.png`;
}
