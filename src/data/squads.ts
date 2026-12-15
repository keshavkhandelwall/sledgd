export interface Player {
  name: string;
  shortName: string;
  role: "BAT" | "WK" | "ALL" | "BOWL";
  isCaptain?: boolean;
  isWK?: boolean;
}

export interface Squad {
  [category: string]: Player[] | string[] | undefined;
}

export const SQUADS: Record<string, Squad> = {
  // ── INDIA ─────────────────────────────────────────────────────
  india: {
    OPENERS: [
      { name: "Abhishek Sharma", shortName: "A. Sharma", role: "BAT" },
      { name: "Sanju Samson", shortName: "S.Samson", role: "WK" },
    ],
    "MIDDLE ORDER": [
      { name: "Ishan Kishan", shortName: "I. Kishan", role: "BAT", isWK: true },
      { name: "Suryakumar Yadav", shortName: "S. Yadav", role: "BAT", isCaptain: true },
      { name: "Tilak Verma", shortName: "T. Verma", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Hardik Pandya", shortName: "H. Pandya", role: "ALL" },
      { name: "Shivam Dubey", shortName: "S. Dube", role: "ALL" },
      { name: "Axar Patel", shortName: "A.Patel", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Jasprit Bumrah", shortName: "J. Bumrah", role: "BOWL" },
      { name: "Varun Chakraravarthy", shortName: "Varun C.", role: "BOWL" },
      { name: "Arshdeep Singh", shortName: "A. Singh", role: "BOWL" },
    ],
  },

  // ── PAKISTAN ──────────────────────────────────────────────────
  pakistan: {
    OPENERS: [
      { name: "Saim Ayub", shortName: "S. Ayub", role: "BAT" },
      { name: "Babar Azam", shortName: "B. Azam", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Fakhar Zaman", shortName: "F. Zaman", role: "BAT" },
      { name: "Salman Ali Agha", shortName: "S. Ali Agha", role: "ALL", isCaptain: true },
      { name: "Usman Khan", shortName: "U. Khan", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Shadab Khan", shortName: "S. Khan", role: "ALL" },
      { name: "Mohammad Nawaz", shortName: "M. Nawaz", role: "ALL" },
      { name: "Faheem Ashraf", shortName: "F. Ashraf", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Shaheen Shah Afridi", shortName: "S. Afridi", role: "BOWL" },
      { name: "Naseem Shah", shortName: "N. Shah", role: "BOWL" },
      { name: "Abrar Ahmed", shortName: "A. Ahmed", role: "BOWL" },
    ],
  },

  // ── SOUTH AFRICA ──────────────────────────────────────────────
  "south africa": {
    OPENERS: [
      { name: "Quinton de Kock", shortName: "Q. de Kock", role: "WK", isWK: true },
      { name: "Aiden Markram", shortName: "A. Markram", role: "BAT", isCaptain: true },
    ],
    "MIDDLE ORDER": [
      { name: "Ryan Rickelton", shortName: "R. Rickelton", role: "BAT" },
      { name: "David Miller", shortName: "D. Miller", role: "BAT" },
      { name: "Dewald Brevis", shortName: "D. Brevis", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Tristan Stubbs", shortName: "T. Stubbs", role: "BAT" },
      { name: "Marco Jansen", shortName: "M. Jansen", role: "ALL" },
      { name: "Corbin Bosch", shortName: "C.Bosch", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Kagiso Rabada", shortName: "K. Rabada", role: "BOWL" },
      { name: "Lungi Ngidi", shortName: "L.Ngidi", role: "BOWL" },
      { name: "Keshav Maharaj", shortName: "K. Maharaj", role: "BOWL" },
    ],
  },

  // ── AFGHANISTAN ───────────────────────────────────────────────
  afghanistan: {
    OPENERS: [
      { name: "Rahmanullah Gurbaz", shortName: "R. Gurbaz", role: "WK", isWK: true },
      { name: "Ibrahim Zadran", shortName: "I. Zadran", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Sediqullah Atal", shortName: "S. Atal", role: "BAT" },
      { name: "Darwish Rasooli", shortName: "D. Rasooli", role: "BAT" },
      { name: "Gulbadin Naib", shortName: "G. Naib", role: "ALL" },
    ],
    "ALL-ROUNDERS": [
      { name: "Mohammad Nabi", shortName: "M. Nabi", role: "ALL" },
      { name: "Azmatullah Omarzai", shortName: "A. Omarzai", role: "ALL" },
      { name: "Rashid Khan", shortName: "R. Khan", role: "BOWL", isCaptain: true },
    ],
    BOWLERS: [
      { name: "Fazalhaq Farooqi", shortName: "F. Farooqi", role: "BOWL" },
      { name: "Naveen Ul Haq", shortName: "Naveen", role: "BOWL" },
      { name: "Noor Ahmad", shortName: "N. Ahmad", role: "BOWL" },
    ],
  },

  // ── USA ───────────────────────────────────────────────────────
  usa: {
    OPENERS: [
      { name: "Monank Patel", shortName: "M. Patel", role: "WK", isCaptain: true, isWK: true },
      { name: "Andries Gous", shortName: "A. Gous", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Shehan Jayasuriya", shortName: "S. Jayasuriya", role: "BAT" },
      { name: "Milind Kumar", shortName: "M. Kumar", role: "BAT" },
      { name: "Sanjay Krishnamurthi", shortName: "S. Krishna", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Harmeet Singh", shortName: "H. Singh", role: "ALL" },
      { name: "Shadley Van Schalkwyk", shortName: "S. Schalkwyk", role: "ALL" },
      { name: "Nosthush Kenjige", shortName: "N. Kenjige", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Saurabh Netravalkar", shortName: "S. Netravalkar", role: "BOWL" },
      { name: "Ali Khan", shortName: "A. Khan", role: "BOWL" },
      { name: "Mohammad Mohsin", shortName: "M. Mohsin", role: "BOWL" },
    ],
  },

  // ── NEPAL ─────────────────────────────────────────────────────
  nepal: {
    OPENERS: [
      { name: "Kushal Bhurtel", shortName: "K. Bhurtel", role: "BAT" },
      { name: "Aasif Sheikh", shortName: "A. Sheikh", role: "WK", isWK: true },
    ],
    "MIDDLE ORDER": [
      { name: "Rohit Paudel", shortName: "R. Paudel", role: "BAT", isCaptain: true },
      { name: "Sundeep Jora", shortName: "S. Jora", role: "BAT" },
      { name: "Aarif Sheikh", shortName: "A. Sheikh", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Dipendra Singh Airee", shortName: "D. Airee", role: "ALL" },
      { name: "Sompal Kami", shortName: "S. Kami", role: "ALL" },
      { name: "Gulshan Jha", shortName: "G. Jha", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Sandeep Lamichhane", shortName: "S. Lamichhane", role: "BOWL" },
      { name: "Karan KC", shortName: "K. KC", role: "BOWL" },
      { name: "Lalit Rajbanshi", shortName: "L. Rajbanshi", role: "BOWL" },
    ],
  },

  // ── AUSTRALIA ─────────────────────────────────────────────────
  australia: {
    OPENERS: [
      { name: "Travis Head", shortName: "T. Head", role: "BAT" },
      { name: "Josh Inglis", shortName: "J. Inglis", role: "WK", isWK: true },
    ],
    "MIDDLE ORDER": [
      { name: "Steve Smith", shortName: "S. Smith", role: "BAT" },
      { name: "Glenn Maxwell", shortName: "G. Maxwell", role: "ALL" },
      { name: "Tim David", shortName: "T. David", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Mitchell Marsh", shortName: "M. Marsh", role: "ALL", isCaptain: true },
      { name: "Marcus Stoinis", shortName: "M. Stoinis", role: "ALL" },
      { name: "Cameron Green", shortName: "C. Green", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Adam Zampa", shortName: "A. Zampa", role: "BOWL" },
      { name: "Nathan Ellis", shortName: "N. Ellis", role: "BOWL" },
      { name: "Xavier Bartlett", shortName: "X. Bartlett", role: "BOWL" },
    ],
  },

  // ── ENGLAND ───────────────────────────────────────────────────
  england: {
    OPENERS: [
      { name: "Jos Buttler", shortName: "J. Buttler", role: "WK", isWK: true },
      { name: "Phil Salt", shortName: "P. Salt", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Harry Brook", shortName: "H. Brook", role: "BAT", isCaptain: true },
      { name: "Will Jacks", shortName: "W. Jacks", role: "BAT" },
      { name: "Ben Duckett", shortName: "B. Duckett", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Sam Curran", shortName: "S. Curran", role: "ALL" },
      { name: "Liam Dawson", shortName: "L. Dawson", role: "ALL" },
      { name: "Jacob Bethell", shortName: "J. Bethell", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Adil Rashid", shortName: "A. Rashid", role: "BOWL" },
      { name: "Jofra Archer", shortName: "J. Archer", role: "BOWL" },
      { name: "Rehan Ahmed", shortName: "R. Ahmed", role: "BOWL" },
    ],
  },

  // ── SRI LANKA ─────────────────────────────────────────────────
  "sri lanka": {
    OPENERS: [
      { name: "Pathum Nissanka", shortName: "P. Nissanka", role: "BAT" },
      { name: "Kusal Mendis", shortName: "K. Mendis", role: "WK", isWK: true },
    ],
    "MIDDLE ORDER": [
      { name: "Charith Asalanka", shortName: "C. Asalanka", role: "BAT" },
      { name: "Kamindu Mendis", shortName: "K. Mendis", role: "BAT" },
      { name: "Kusal Janith Perera", shortName: "K. Perera", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Dasun Shanaka", shortName: "D. Shanaka", role: "ALL", isCaptain: true },
      { name: "Wanindu Hasaranga", shortName: "W. Hasaranga", role: "ALL" },
      { name: "Dunith Wellalage", shortName: "D. Wellalage", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Maheesh Theekshana", shortName: "M. Theekshana", role: "BOWL" },
      { name: "Dushmantha Chameera", shortName: "D. Chameera", role: "BOWL" },
      { name: "Dilshan Madushanka", shortName: "D. Madushanka", role: "BOWL" },
    ],
  },

  // ── BANGLADESH ────────────────────────────────────────────────
  bangladesh: {
    OPENERS: [
      { name: "Litton Das", shortName: "L. Das", role: "WK", isCaptain: true, isWK: true },
      { name: "Tanzid Hasan", shortName: "T. Hasan", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Tawhid Hridoy", shortName: "T. Hridoy", role: "BAT" },
      { name: "Shakib Al Hasan", shortName: "S. Al Hasan", role: "ALL" },
      { name: "Shamim Hossain", shortName: "S. Hossain", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Shak Mahedi Hasan", shortName: "Mahedi", role: "ALL" },
      { name: "Rishad Hossain", shortName: "R. Hossain", role: "ALL" },
      { name: "Mustafizur Rahman", shortName: "M. Rahman", role: "BOWL" },
    ],
    BOWLERS: [
      { name: "Taskin Ahmed", shortName: "T. Ahmed", role: "BOWL" },
      { name: "Tanzim Hasan Sakib", shortName: "Tanzim", role: "BOWL" },
      { name: "Shoriful Islam", shortName: "Shoriful", role: "BOWL" },
    ],
  },

  // ── WEST INDIES ───────────────────────────────────────────────
  "west indies": {
    OPENERS: [
      { name: "Brandon King", shortName: "B. King", role: "BAT" },
      { name: "Johnson Charles", shortName: "J. Charles", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Shai Hope", shortName: "S. Hope", role: "WK", isCaptain: true, isWK: true },
      { name: "Nicholas Pooran", shortName: "N. Pooran", role: "WK" },
      { name: "Rovman Powell", shortName: "R. Powell", role: "BAT" },
    ],
    "ALL-ROUNDERS": [
      { name: "Andre Russell", shortName: "A. Russell", role: "ALL" },
      { name: "Jason Holder", shortName: "J. Holder", role: "ALL" },
      { name: "Romario Shepherd", shortName: "R. Shepherd", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Akeal Hosein", shortName: "A. Hosein", role: "BOWL" },
      { name: "Alzarri Joseph", shortName: "A. Joseph", role: "BOWL" },
      { name: "Gudakesh Motie", shortName: "G. Motie", role: "BOWL" },
    ],
  },

  // ── ZIMBABWE ──────────────────────────────────────────────────
  zimbabwe: {
    OPENERS: [
      { name: "Tadiwanashe Marumani", shortName: "T. Marumani", role: "BAT" },
      { name: "Brian Bennett", shortName: "B. Bennett", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Dion Myers", shortName: "D. Myers", role: "BAT" },
      { name: "Sikandar Raza", shortName: "S. Raza", role: "ALL", isCaptain: true },
      { name: "Clive Madande", shortName: "C. Madande", role: "WK", isWK: true },
    ],
    "ALL-ROUNDERS": [
      { name: "Ryan Burl", shortName: "R. Burl", role: "ALL" },
      { name: "Bradley Evans", shortName: "B. Evans", role: "ALL" },
      { name: "Wellington Masakadza", shortName: "W. Masakadza", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Blessing Muzarabani", shortName: "B. Muzarabani", role: "BOWL" },
      { name: "Richard Ngarava", shortName: "R. Ngarava", role: "BOWL" },
      { name: "Graeme Cremer", shortName: "G. Cremer", role: "BOWL" },
    ],
  },

  // ── NETHERLANDS ───────────────────────────────────────────────
  netherlands: {
    OPENERS: [
      { name: "Max O'Dowd", shortName: "M. O'Dowd", role: "BAT" },
      { name: "Michael Levitt", shortName: "M. Levitt", role: "BAT" },
    ],
    "MIDDLE ORDER": [
      { name: "Scott Edwards", shortName: "S. Edwards", role: "WK", isCaptain: true, isWK: true },
      { name: "Colin Ackermann", shortName: "C. Ackermann", role: "BAT" },
      { name: "Bas de Leede", shortName: "B. de Leede", role: "ALL" },
    ],
    "ALL-ROUNDERS": [
      { name: "Roelof van der Merwe", shortName: "Roelof", role: "ALL" },
      { name: "Logan van Beek", shortName: "L. van Beek", role: "ALL" },
      { name: "Saqib Zulfiqar", shortName: "S. Zulfiqar", role: "ALL" },
    ],
    BOWLERS: [
      { name: "Paul van Meekeren", shortName: "Paul", role: "BOWL" },
      { name: "Fred Klaassen", shortName: "Fred", role: "BOWL" },
      { name: "Aryan Dutt", shortName: "A. Dutt", role: "BOWL" },
    ],
  },

  // ── IRELAND ───────────────────────────────────────────────────
  ireland: {
    OPENERS: [
      { name: "Ross Adair", shortName: "R. Adair", role: "BAT" },
      { name: "Lorcan Tucker", shortName: "L. Tucker", role: "WK", isWK: true },
    ],
    "MIDDLE ORDER": [
      { name: "Harry Tector", shortName: "H. Tector", role: "BAT" },
      { name: "Curtis Campher", shortName: "C. Campher", role: "ALL" },
      { name: "George Dockrell", shortName: "G. Dockrell", role: "ALL" },
    ],
    "ALL-ROUNDERS": [
      { name: "Mark Adair", shortName: "M. Adair", role: "ALL" },
      { name: "Gareth Delany", shortName: "G. Delany", role: "ALL" },
      { name: "Barry McCarthy", shortName: "B. McCarthy", role: "BOWL" },
    ],
    BOWLERS: [
      { name: "Josh Little", shortName: "J. Little", role: "BOWL" },
      { name: "Craig Young", shortName: "C. Young", role: "BOWL" },
      { name: "Ben White", shortName: "B. White", role: "BOWL" },
    ],
  },
    // ── CHENNAI SUPER KINGS ───────────────────────────────────
    "chennai super kings": {
      OPENERS: [
        { name: "Ruturaj Gaikwad", shortName: "R. Gaikwad", role: "BAT", isCaptain: true },
        { name: "Sanju Samson", shortName: "S. Samson", role: "WK", isWK: true },
        { name: "Ayush Mhatre", shortName: "A. Mhatre", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "MS Dhoni", shortName: "MS Dhoni", role: "WK", isWK: true },
        { name: "Shivam Dube", shortName: "S. Dube", role: "ALL" },
        { name: "Sarfaraz Khan", shortName: "S. Khan", role: "BAT" },
        { name: "Dewald Brevis", shortName: "D. Brevis", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Jamie Overton", shortName: "J. Overton", role: "ALL" },
        { name: "Shreyas Gopal", shortName: "S. Gopal", role: "ALL" },
        { name: "Prashant Veer", shortName: "P. Veer", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Noor Ahmad", shortName: "N. Ahmad", role: "BOWL" },
        { name: "Khaleel Ahmed", shortName: "K. Ahmed", role: "BOWL" },
        { name: "Nathan Ellis", shortName: "N. Ellis", role: "BOWL" },
        { name: "Mukesh Choudhary", shortName: "M. Choudhary", role: "BOWL" },
        { name: "Anshul Kamboj", shortName: "A. Kamboj", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Matt Henry", shortName: "M. Henry", role: "BOWL" },
        { name: "Zak Foulkes", shortName: "Z. Foulkes", role: "BOWL" },
      ],
      IMPACT: ["Sanju Samson", "Shivam Dube", "Noor Ahmad", "Nathan Ellis"],
    },
  
    // ── MUMBAI INDIANS ────────────────────────────────────────
    "mumbai indians": {
      OPENERS: [
        { name: "Rohit Sharma", shortName: "Rohit", role: "BAT" },
        { name: "Quinton de Kock", shortName: "Q. de Kock", role: "WK", isWK: true },
        { name: "Tilak Varma", shortName: "T. Varma", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "Suryakumar Yadav", shortName: "SKY", role: "BAT" },
        { name: "Hardik Pandya", shortName: "H. Pandya", role: "ALL", isCaptain: true },
        { name: "Ishan Kishan", shortName: "I. Kishan", role: "WK", isWK: true },
        { name: "Will Jacks", shortName: "W. Jacks", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Mitchell Santner", shortName: "M. Santner", role: "ALL" },
        { name: "Shardul Thakur", shortName: "S. Thakur", role: "ALL" },
        { name: "Naman Dhir", shortName: "N. Dhir", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Jasprit Bumrah", shortName: "Bumrah", role: "BOWL" },
        { name: "Trent Boult", shortName: "T. Boult", role: "BOWL" },
        { name: "Deepak Chahar", shortName: "D. Chahar", role: "BOWL" },
        { name: "Mayank Markande", shortName: "M. Markande", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Sherfane Rutherford", shortName: "Sherfane", role: "ALL" },
        { name: "Allah Ghazanfar", shortName: "Allah", role: "BOWL" },
      ],
      IMPACT: ["Rohit Sharma", "Jasprit Bumrah", "Will Jacks", "Shardul Thakur"],
    },
  
    // ── ROYAL CHALLENGERS BENGALURU ───────────────────────────
    "royal challengers bengaluru": {
      OPENERS: [
        { name: "Virat Kohli", shortName: "Kohli", role: "BAT" },
        { name: "Phil Salt", shortName: "P. Salt", role: "WK", isWK: true },
        { name: "Devdutt Padikkal", shortName: "D. Padikkal", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "Rajat Patidar", shortName: "R. Patidar", role: "BAT", isCaptain: true },
        { name: "Jitesh Sharma", shortName: "J. Sharma", role: "WK", isWK: true },
        { name: "Venkatesh Iyer", shortName: "V. Iyer", role: "ALL" },
        { name: "Tim David", shortName: "T. David", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Krunal Pandya", shortName: "K. Pandya", role: "ALL" },
        { name: "Romario Shepherd", shortName: "R. Shepherd", role: "ALL" },
        { name: "Jacob Bethell", shortName: "J. Bethell", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Josh Hazlewood", shortName: "J. Hazlewood", role: "BOWL" },
        { name: "Bhuvneshwar Kumar", shortName: "Bhuvi", role: "BOWL" },
        { name: "Yash Dayal", shortName: "Y. Dayal", role: "BOWL" },
        { name: "Nuwan Thushara", shortName: "N. Thushara", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Jacob Duffy", shortName: "J. Duffy", role: "BOWL" },
        { name: "Suyash Sharma", shortName: "S. Sharma", role: "BOWL" },
      ],
      IMPACT: ["Virat Kohli", "Josh Hazlewood", "Tim David", "Krunal Pandya"],
    },
  
    // ── KOLKATA KNIGHT RIDERS ────────────────────────────────
    "kolkata knight riders": {
      OPENERS: [
        { name: "Ajinkya Rahane", shortName: "A. Rahane", role: "BAT", isCaptain: true },
        { name: "Finn Allen", shortName: "F. Allen", role: "WK", isWK: true },
        { name: "Angkrish Raghuvanshi", shortName: "A. Raghuvanshi", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "Rinku Singh", shortName: "R. Singh", role: "BAT" },
        { name: "Rahul Tripathi", shortName: "R. Tripathi", role: "BAT" },
        { name: "Cameron Green", shortName: "C. Green", role: "ALL" },
        { name: "Rachin Ravindra", shortName: "R. Ravindra", role: "ALL" },
      ],
      "ALL-ROUNDERS": [
        { name: "Sunil Narine", shortName: "S. Narine", role: "ALL" },
        { name: "Mustafizur Rahman", shortName: "M. Rahman", role: "ALL" },
        { name: "Ramandeep Singh", shortName: "R. Singh", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Varun Chakravarthy", shortName: "V. Chakravarthy", role: "BOWL" },
        { name: "Harshit Rana", shortName: "H. Rana", role: "BOWL" },
        { name: "Vaibhav Arora", shortName: "V. Arora", role: "BOWL" },
        { name: "Matheesha Pathirana", shortName: "M. Pathirana", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Umran Malik", shortName: "Umran", role: "BOWL" },
        { name: "Manish Pandey", shortName: "M. Pandey", role: "BAT" },
      ],
      IMPACT: ["Sunil Narine", "Cameron Green", "Varun Chakravarthy", "Matheesha Pathirana"],
    },
  
    // ── SUNRISERS HYDERABAD ──────────────────────────────────
    "sunrisers hyderabad": {
      OPENERS: [
        { name: "Travis Head", shortName: "T. Head", role: "BAT", isCaptain: true },
        { name: "Abhishek Sharma", shortName: "A. Sharma", role: "BAT" },
        { name: "Ishan Kishan", shortName: "I. Kishan", role: "WK", isWK: true },
      ],
      "MIDDLE ORDER": [
        { name: "Heinrich Klaasen", shortName: "H. Klaasen", role: "WK", isWK: true },
        { name: "Nitish Kumar Reddy", shortName: "N. Reddy", role: "ALL" },
        { name: "Liam Livingstone", shortName: "L. Livingstone", role: "ALL" },
        { name: "Kamindu Mendis", shortName: "K. Mendis", role: "ALL" },
      ],
      "ALL-ROUNDERS": [
        { name: "Pat Cummins", shortName: "P. Cummins", role: "ALL" },
        { name: "Washington Sundar", shortName: "W. Sundar", role: "ALL" },
        { name: "Harshal Patel", shortName: "H. Patel", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Mohammed Shami", shortName: "M. Shami", role: "BOWL" },
        { name: "Bhuvneshwar Kumar", shortName: "Bhuvi", role: "BOWL" },
        { name: "Adam Zampa", shortName: "A. Zampa", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Rahul Chahar", shortName: "R. Chahar", role: "BOWL" },
      ],
      IMPACT: ["Travis Head", "Pat Cummins", "Heinrich Klaasen", "Abhishek Sharma"],
    },
  
    // ── DELHI CAPITALS ───────────────────────────────────────
    "delhi capitals": {
      OPENERS: [
        { name: "David Warner", shortName: "D. Warner", role: "BAT" },
        { name: "Prithvi Shaw", shortName: "P. Shaw", role: "BAT" },
        { name: "Abishek Porel", shortName: "A. Porel", role: "WK", isWK: true },
      ],
      "MIDDLE ORDER": [
        { name: "KL Rahul", shortName: "KL Rahul", role: "WK", isWK: true },
        { name: "Axar Patel", shortName: "Axar", role: "ALL", isCaptain: true },
        { name: "Tristan Stubbs", shortName: "T. Stubbs", role: "BAT" },
        { name: "David Miller", shortName: "D. Miller", role: "BAT" },
        { name: "Ben Duckett", shortName: "B. Duckett", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Ashutosh Sharma", shortName: "A. Sharma", role: "ALL" },
        { name: "Vipraj Nigam", shortName: "V. Nigam", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Mitchell Starc", shortName: "M. Starc", role: "BOWL" },
        { name: "Kuldeep Yadav", shortName: "Kuldeep", role: "BOWL" },
        { name: "Mukesh Kumar", shortName: "M. Kumar", role: "BOWL" },
        { name: "T. Natarajan", shortName: "Natarajan", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Karun Nair", shortName: "K. Nair", role: "BAT" },
        { name: "Dushmantha Chameera", shortName: "D. Chameera", role: "BOWL" },
      ],
      IMPACT: ["Axar Patel", "Kuldeep Yadav", "KL Rahul", "Mitchell Starc"],
    },
  
    // ── GUJARAT TITANS ───────────────────────────────────────
    "gujarat titans": {
      OPENERS: [
        { name: "Shubman Gill", shortName: "S. Gill", role: "BAT", isCaptain: true },
        { name: "Sai Sudharsan", shortName: "S. Sudharsan", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "Jos Buttler", shortName: "J. Buttler", role: "WK", isWK: true },
        { name: "Glenn Phillips", shortName: "G. Phillips", role: "WK", isWK: true },
        { name: "Shahrukh Khan", shortName: "S. Khan", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Washington Sundar", shortName: "W. Sundar", role: "ALL" },
        { name: "Rahul Tewatia", shortName: "R. Tewatia", role: "ALL" },
        { name: "Jason Holder", shortName: "J. Holder", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Rashid Khan", shortName: "Rashid", role: "BOWL" },
        { name: "Kagiso Rabada", shortName: "K. Rabada", role: "BOWL" },
        { name: "Mohammed Siraj", shortName: "M. Siraj", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Prasidh Krishna", shortName: "P. Krishna", role: "BOWL" },
        { name: "Ishant Sharma", shortName: "I. Sharma", role: "BOWL" },
      ],
      IMPACT: ["Shubman Gill", "Rashid Khan", "Jos Buttler", "Mohammed Siraj"],
    },
  
    // ── PUNJAB KINGS ─────────────────────────────────────────
    "punjab kings": {
      OPENERS: [
        { name: "Shreyas Iyer", shortName: "S. Iyer", role: "BAT", isCaptain: true },
        { name: "Prabhsimran Singh", shortName: "P. Singh", role: "WK", isWK: true },
      ],
      "MIDDLE ORDER": [
        { name: "Nehal Wadhera", shortName: "N. Wadhera", role: "BAT" },
        { name: "Shashank Singh", shortName: "S. Singh", role: "BAT" },
        { name: "Vishnu Vinod", shortName: "V. Vinod", role: "WK", isWK: true },
      ],
      "ALL-ROUNDERS": [
        { name: "Marcus Stoinis", shortName: "M. Stoinis", role: "ALL" },
        { name: "Marco Jansen", shortName: "M. Jansen", role: "ALL" },
        { name: "Azmatullah Omarzai", shortName: "A. Omarzai", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Arshdeep Singh", shortName: "Arshdeep", role: "BOWL" },
        { name: "Yuzvendra Chahal", shortName: "Chahal", role: "BOWL" },
        { name: "Lockie Ferguson", shortName: "Lockie", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Harpreet Brar", shortName: "H. Brar", role: "BOWL" },
        { name: "Yash Thakur", shortName: "Yash", role: "BOWL" },
      ],
      IMPACT: ["Arshdeep Singh", "Marcus Stoinis", "Shreyas Iyer", "Yuzvendra Chahal"],
    },
  
    // ── RAJASTHAN ROYALS ─────────────────────────────────────
    "rajasthan royals": {
      OPENERS: [
        { name: "Yashasvi Jaiswal", shortName: "Y. Jaiswal", role: "BAT" },
        { name: "Dhruv Jurel", shortName: "D. Jurel", role: "WK", isWK: true },
      ],
      "MIDDLE ORDER": [
        { name: "Riyan Parag", shortName: "R. Parag", role: "ALL", isCaptain: true },
        { name: "Shimron Hetmyer", shortName: "S. Hetmyer", role: "BAT" },
        { name: "Nitish Rana", shortName: "N. Rana", role: "BAT" },
        { name: "Donovan Ferreira", shortName: "D. Ferreira", role: "BAT" },
      ],
      "ALL-ROUNDERS": [
        { name: "Ravindra Jadeja", shortName: "Jadeja", role: "ALL" },
        { name: "Sam Curran", shortName: "S. Curran", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Jofra Archer", shortName: "J. Archer", role: "BOWL" },
        { name: "Ravi Bishnoi", shortName: "R. Bishnoi", role: "BOWL" },
        { name: "Sandeep Sharma", shortName: "S. Sharma", role: "BOWL" },
        { name: "Nandre Burger", shortName: "N. Burger", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Adam Milne", shortName: "A. Milne", role: "BOWL" },
        { name: "Tushar Deshpande", shortName: "Tushar", role: "BOWL" },
      ],
      IMPACT: ["Yashasvi Jaiswal", "Jofra Archer", "Riyan Parag", "Ravindra Jadeja"],
    },
  
    // ── LUCKNOW SUPER GIANTS ─────────────────────────────────
    "lucknow super giants": {
      OPENERS: [
        { name: "Aiden Markram", shortName: "A. Markram", role: "BAT" },
        { name: "Matthew Breetzke", shortName: "M. Breetzke", role: "BAT" },
      ],
      "MIDDLE ORDER": [
        { name: "Rishabh Pant", shortName: "R. Pant", role: "WK", isCaptain: true, isWK: true },
        { name: "Nicholas Pooran", shortName: "N. Pooran", role: "WK", isWK: true },
        { name: "Ayush Badoni", shortName: "A. Badoni", role: "BAT" },
        { name: "Abdul Samad", shortName: "A. Samad", role: "ALL" },
      ],
      "ALL-ROUNDERS": [
        { name: "Wanindu Hasaranga", shortName: "W. Hasaranga", role: "ALL" },
        { name: "Shahbaz Ahmed", shortName: "S. Ahmed", role: "ALL" },
      ],
      BOWLERS: [
        { name: "Mohammed Shami", shortName: "M. Shami", role: "BOWL" },
        { name: "Mayank Yadav", shortName: "M. Yadav", role: "BOWL" },
        { name: "Anrich Nortje", shortName: "A. Nortje", role: "BOWL" },
      ],
      RESERVE: [
        { name: "Mitchell Marsh", shortName: "M. Marsh", role: "ALL" },
        { name: "Avesh Khan", shortName: "A. Khan", role: "BOWL" },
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

