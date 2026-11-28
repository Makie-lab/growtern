#!/usr/bin/env node
/** Creates a researcher account:  RESEARCHER_PASSWORD=... node scripts/create-researcher.mjs you@example.com "Your Name" */
import bcrypt from "bcryptjs";
import { connect } from "./db-pool.mjs";
const [email, name = "Researcher"] = process.argv.slice(2);
const pass = process.env.RESEARCHER_PASSWORD ?? "";
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('Usage: RESEARCHER_PASSWORD=... node scripts/create-researcher.mjs you@example.com "Your Name"'); process.exit(1); }
if (pass.length < 10) { console.error("Set RESEARCHER_PASSWORD (at least 10 characters)."); process.exit(1); }
const pool = await connect();
const req = pool.request();
req.input("e", email).input("n", name).input("h", await bcrypt.hash(pass, 10));
const r = await req.query("EXEC careerpath.sp_register_account @e, @n, @h, 'researcher'");
console.log(`Researcher account #${r.recordset[0].p_account_id} created for ${email}`);
await pool.close();
