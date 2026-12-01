import { assertLocalDatabase } from "../local-database-guard";

describe("assertLocalDatabase (integration tests never write to a cloud database)", () => {
  it.each(["postgresql://postgres:postgres@localhost:5442/khaled_nassar", "postgresql://u:p@127.0.0.1:5432/test", "postgresql://u:p@postgres:5432/test"])(
    "allows a local or CI database: %s",
    (url) => expect(() => assertLocalDatabase(url)).not.toThrow(),
  );

  it("refuses a cloud database, without printing its password", () => {
    const url = "postgresql://neondb_owner:secret-password@ep-long-shadow.eu-central-1.aws.neon.tech/neondb?sslmode=require";
    expect(() => assertLocalDatabase(url)).toThrow(/ep-long-shadow\.eu-central-1\.aws\.neon\.tech/);
    expect(() => assertLocalDatabase(url)).not.toThrow(/secret-password/);
  });

  it("refuses when no database is set", () => {
    expect(() => assertLocalDatabase(undefined)).toThrow(/DATABASE_URL/);
  });
});
