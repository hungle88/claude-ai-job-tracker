/**
 * Development seed: one fictional user with sample applications. All names, companies and
 * addresses are made up (example.com / example.org). Safe to rerun: it upserts the demo user and
 * replaces only that user's applications. Refuses to run in production.
 */
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client.js";

const DEMO_EMAIL = "demo@example.com";

type SeedApplication = Omit<Prisma.JobApplicationCreateManyInput, "userId">;

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

const applications: SeedApplication[] = [
  {
    company: "Northwind Analytics",
    jobTitle: "Senior Frontend Engineer",
    location: "Austin, TX",
    workArrangement: "HYBRID",
    salaryMin: 140_000,
    salaryMax: 165_000,
    salaryCurrency: "USD",
    jobUrl: "https://careers.northwind.example.com/jobs/1042",
    jobDescription: "Build data-visualisation features in React and TypeScript.",
    status: "INTERVIEWING",
    appliedDate: day("2026-11-03"),
    recruiterName: "Priya Raman",
    recruiterEmail: "priya.raman@northwind.example.com",
    notes: "Second-round technical interview scheduled. Prepare a system design walkthrough.",
  },
  {
    company: "Bluefin Logistics",
    jobTitle: "Full-Stack Developer",
    location: "Remote (US)",
    workArrangement: "REMOTE",
    salaryMin: 120_000,
    salaryMax: 140_000,
    salaryCurrency: "USD",
    jobUrl: "https://jobs.bluefin.example.org/full-stack-developer",
    status: "APPLIED",
    appliedDate: day("2026-12-01"),
    notes: "Applied through the careers page.",
  },
  {
    company: "Cedar & Pine Health",
    jobTitle: "Software Engineer II",
    location: "Denver, CO",
    workArrangement: "ONSITE",
    status: "SCREENING",
    appliedDate: day("2026-11-20"),
    recruiterName: "Marcus Lee",
    recruiterEmail: "marcus.lee@cedarpine.example.com",
    notes: "Recruiter call went well; waiting on the hiring manager.",
  },
  {
    company: "Lumen Robotics",
    jobTitle: "Frontend Engineer",
    location: "Boston, MA",
    workArrangement: "HYBRID",
    salaryMin: 130_000,
    salaryMax: 150_000,
    salaryCurrency: "USD",
    status: "OFFER",
    appliedDate: day("2026-10-14"),
    recruiterName: "Elena Petrova",
    recruiterEmail: "elena.petrova@lumen.example.com",
    notes: "Verbal offer received. Written offer expected this week.",
  },
  {
    company: "Harbor Fintech",
    jobTitle: "TypeScript Engineer",
    location: "New York, NY",
    workArrangement: "HYBRID",
    status: "REJECTED",
    appliedDate: day("2026-10-02"),
    notes: "Rejected after the take-home. Feedback: add more tests.",
  },
  {
    company: "Quillsoft",
    jobTitle: "Product Engineer",
    location: "Remote (Americas)",
    workArrangement: "REMOTE",
    salaryMin: 110_000,
    salaryMax: 135_000,
    salaryCurrency: "USD",
    jobUrl: "https://quillsoft.example.com/careers/product-engineer",
    status: "WISHLIST",
    notes: "Referral possible through a former colleague.",
  },
  {
    company: "Greenline Energy",
    jobTitle: "Web Platform Engineer",
    location: "Toronto, ON",
    workArrangement: "HYBRID",
    salaryMin: 125_000,
    salaryMax: 145_000,
    salaryCurrency: "CAD",
    status: "APPLIED",
    appliedDate: day("2026-11-28"),
  },
  {
    company: "Atlas Learning",
    jobTitle: "React Developer",
    location: "Remote (EU)",
    workArrangement: "REMOTE",
    salaryMin: 70_000,
    salaryMax: 85_000,
    salaryCurrency: "EUR",
    status: "WITHDRAWN",
    appliedDate: day("2026-09-18"),
    notes: "Withdrew: role changed to mostly mobile work.",
  },
  {
    company: "Summit Retail Group",
    jobTitle: "Senior Software Engineer",
    location: "Seattle, WA",
    workArrangement: "ONSITE",
    salaryMin: 160_000,
    salaryMax: 185_000,
    salaryCurrency: "USD",
    status: "SCREENING",
    appliedDate: day("2026-11-25"),
    recruiterName: "Jordan Alvarez",
    recruiterEmail: "jordan.alvarez@summit.example.org",
  },
  {
    company: "Kestrel Security",
    jobTitle: "Frontend Engineer, Dashboards",
    location: "Remote (US)",
    workArrangement: "REMOTE",
    status: "WISHLIST",
    jobUrl: "https://kestrel.example.com/jobs/frontend-dashboards",
  },
  {
    company: "Orchard Media",
    jobTitle: "JavaScript Engineer",
    location: "Chicago, IL",
    workArrangement: "HYBRID",
    salaryMin: 115_000,
    salaryMax: 130_000,
    salaryCurrency: "USD",
    status: "ACCEPTED",
    appliedDate: day("2026-08-30"),
    recruiterName: "Sam Okafor",
    recruiterEmail: "sam.okafor@orchard.example.com",
    notes: "Accepted (sample record for the dashboard's accepted state).",
  },
  {
    company: "Tidewater Travel",
    jobTitle: "Software Engineer, Booking",
    location: "Miami, FL",
    workArrangement: "ONSITE",
    status: "REJECTED",
    appliedDate: day("2026-09-05"),
  },
];

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production");
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("Set SEED_DEMO_PASSWORD (at least 12 characters) in server/.env to seed");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const passwordHash = await hash(password);
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email: DEMO_EMAIL },
        update: { name: "Demo User", passwordHash },
        create: { email: DEMO_EMAIL, name: "Demo User", passwordHash },
      });
      await tx.jobApplication.deleteMany({ where: { userId: user.id } });
      await tx.jobApplication.createMany({
        data: applications.map((a) => ({ ...a, userId: user.id })),
      });
    });
    console.log(`Seeded ${DEMO_EMAIL} with ${applications.length} applications.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
