export interface Project {
  id: string;
  title: string;
  category: "Roads & Transport" | "Health & Sanitation" | "Agriculture & Markets" | "Education & Youth" | "Power & Infrastructure";
  ward: string;
  location: string;
  status: "Completed" | "Ongoing" | "Planning";
  completionDate: string;
  description: string;
  impact: string;
  images?: string[];
}

export const PROJECTS: Project[] = [
  {
    id: "proj-7",
    title: "Asphalting of Ilese Mosque-Aledo-Tolgate Road (Old Epe Road)",
    category: "Roads & Transport",
    ward: "Ward 8 (Ilese)",
    location: "Ilese, Old Epe Road",
    status: "Completed",
    completionDate: "Nov 2026",
    description: "Asphalting of the Ilese Mosque-Aledo-Tolgate Road (Old Epe Road). The completed 0.6km stretch, delivered on 30 November 2026, marks the completion of the first phase of the 1.25km rehabilitation of this busy road by the administration of Hon. Folusho Joseph Badejo, Executive Chairman, Ijebu North East LGA.",
    impact: "Restores smooth, all-season passage for residents, traders and motorists along the Old Epe Road corridor in Ilese.",
    images: [
      "/images/projects/ilese-aledo-tolgate-road/01.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/02.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/03.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/04.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/05.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/06.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/07.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/08.jpeg",
      "/images/projects/ilese-aledo-tolgate-road/09.jpeg",
    ]
  },
  {
    id: "proj-1",
    title: "the LGA - Olodo Agrarian Corridor Road Grading & Culvert Construction",
    category: "Roads & Transport",
    ward: "Ward 1 (the LGA)",
    location: "the LGA Town - Olodo Farm Junction",
    status: "Completed",
    completionDate: "Q2 2026",
    description: "Full grading, drainage expansion, and reinforced concrete culvert installation to facilitate agricultural produce transport from rural farmlands to regional markets.",
    impact: "Reduces farm produce transit time by 45% for over 2,500 local farmers.",
  },
  {
    id: "proj-2",
    title: "Modernized Grain & Cassava Processing Depot and Cold Storage",
    category: "Agriculture & Markets",
    ward: "Ward 3 (Alabata)",
    location: "Alabata Central Market Area",
    status: "Ongoing",
    completionDate: "Q3 2026",
    description: "Construction of solar-powered grain storage facilities, automated cassava chipping machines, and hygienic produce drying sheds.",
    impact: "Prevents post-harvest losses and empowers local cooperative farmers.",
  },
  {
    id: "proj-3",
    title: "Solar Street Lighting Project across 10 Council Wards",
    category: "Power & Infrastructure",
    ward: "All 10 Wards",
    location: "Major Junctions, Markets & Secretariat Corridors",
    status: "Completed",
    completionDate: "Q1 2026",
    description: "Deployment of 350 integrated standalone all-in-one solar LED streetlights to illuminate key trading posts, police posts, and transit junctions.",
    impact: "Boosted nighttime economic activities and improved communal security.",
  },
  {
    id: "proj-4",
    title: "Rehabilitation & Solar Electrification of Itesi Primary Healthcare Centre",
    category: "Health & Sanitation",
    ward: "Ward 7 (Itesi / Camp)",
    location: "Itesi Healthcare Facility Complex",
    status: "Completed",
    completionDate: "Q2 2026",
    description: "Comprehensive structural overhaul, maternity ward refitting, installation of 5kVA solar inverter system, and provision of essential cold chain vaccine refrigerators.",
    impact: "Provides 24/7 reliable maternal and emergency pediatric care.",
  },
  {
    id: "proj-5",
    title: "Youth Digital Innovation & Technical Vocational Skill Centre",
    category: "Education & Youth",
    ward: "Ward 4 (Obantoko)",
    location: "Obantoko Youth Centre",
    status: "Ongoing",
    completionDate: "Q4 2026",
    description: "State-of-the-art computer training lab, coding bootcamps, automotive diagnostics workshops, and solar installation training facility.",
    impact: "Trains 1,200 youth annually in high-demand technological and trade crafts.",
  },
  {
    id: "proj-6",
    title: "Quarry Corridor Heavy-Duty Bypass Road Rehabilitation",
    category: "Roads & Transport",
    ward: "Ward 5 (Ilugun)",
    location: "Ilugun Mining Corridor",
    status: "Ongoing",
    completionDate: "Q3 2026",
    description: "Reinforced crushed-rock base and heavy-duty asphalt resurfacing to support granite haulage vehicles while protecting inner residential roads.",
    impact: "Eliminates heavy truck traffic through residential neighbourhoods.",
  },
];
