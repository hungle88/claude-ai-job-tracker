import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import { createUser, expectConstraintViolation, truncateAll } from "./helpers.js";

const tokenHash = () => createHash("sha256").update(randomBytes(32)).digest("hex");
const inOneDay = () => new Date(Date.now() + 86_400_000);

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("User", () => {
  it("rejects a duplicate email", async () => {
    await createUser({ email: "same@example.com" });
    await expect(createUser({ email: "same@example.com" })).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("rejects an email that is not lowercase", async () => {
    await expectConstraintViolation(
      createUser({ email: "Mixed@Example.com" }),
      "User_email_lowercase_check",
    );
  });

  it("rejects a blank name", async () => {
    await expectConstraintViolation(createUser({ name: "   " }), "User_name_not_blank_check");
  });
});

describe("JobApplication", () => {
  it("defaults status to WISHLIST and stores appliedDate as a date", async () => {
    const user = await createUser();
    const app = await prisma.jobApplication.create({
      data: {
        userId: user.id,
        company: "Example Corp",
        jobTitle: "Engineer",
        appliedDate: new Date("2026-03-15T23:30:00Z"),
      },
    });
    expect(app.status).toBe("WISHLIST");
    expect(app.appliedDate?.toISOString()).toBe("2026-03-15T00:00:00.000Z");
  });

  it.each([
    ["JobApplication_company_not_blank_check", { company: " " }],
    ["JobApplication_jobTitle_not_blank_check", { jobTitle: "" }],
    ["JobApplication_salaryMin_nonnegative_check", { salaryMin: -1 }],
    ["JobApplication_salaryMax_nonnegative_check", { salaryMax: -1 }],
    ["JobApplication_salary_range_check", { salaryMin: 200_000, salaryMax: 100_000 }],
    ["JobApplication_salaryCurrency_format_check", { salaryCurrency: "usd" }],
  ])("enforces %s", async (constraint, overrides) => {
    const user = await createUser();
    await expectConstraintViolation(
      prisma.jobApplication.create({
        data: { userId: user.id, company: "Example Corp", jobTitle: "Engineer", ...overrides },
      }),
      constraint,
    );
  });

  it("accepts an equal salary range and a valid currency", async () => {
    const user = await createUser();
    await expect(
      prisma.jobApplication.create({
        data: {
          userId: user.id,
          company: "Example Corp",
          jobTitle: "Engineer",
          salaryMin: 100_000,
          salaryMax: 100_000,
          salaryCurrency: "USD",
        },
      }),
    ).resolves.toMatchObject({ salaryMin: 100_000, salaryMax: 100_000 });
  });

  it("rejects an application for a user that does not exist", async () => {
    await expect(
      prisma.jobApplication.create({
        data: { userId: "missing-user", company: "Example Corp", jobTitle: "Engineer" },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });
});

describe("Session", () => {
  it("rejects a duplicate token hash", async () => {
    const user = await createUser();
    const hash = tokenHash();
    await prisma.session.create({
      data: { userId: user.id, tokenHash: hash, expiresAt: inOneDay() },
    });
    await expect(
      prisma.session.create({ data: { userId: user.id, tokenHash: hash, expiresAt: inOneDay() } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("rejects a token hash that is not 64 lowercase hex characters", async () => {
    const user = await createUser();
    await expectConstraintViolation(
      prisma.session.create({
        data: { userId: user.id, tokenHash: "Z".repeat(64), expiresAt: inOneDay() },
      }),
      "Session_tokenHash_format_check",
    );
  });
});

describe("deleting a user", () => {
  it("cascades to their applications and sessions but leaves other users alone", async () => {
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    for (const user of [alice, bob]) {
      await prisma.jobApplication.create({
        data: { userId: user.id, company: "Example Corp", jobTitle: "Engineer" },
      });
      await prisma.session.create({
        data: { userId: user.id, tokenHash: tokenHash(), expiresAt: inOneDay() },
      });
    }

    await prisma.user.delete({ where: { id: alice.id } });

    expect(await prisma.jobApplication.count({ where: { userId: alice.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: alice.id } })).toBe(0);
    expect(await prisma.jobApplication.count({ where: { userId: bob.id } })).toBe(1);
    expect(await prisma.session.count({ where: { userId: bob.id } })).toBe(1);
  });
});
