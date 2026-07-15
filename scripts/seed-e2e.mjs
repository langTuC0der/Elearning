/**
 * Seed Auth users + course/assignment for full Playwright E2E.
 *   node scripts/seed-e2e.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvLocal() {
  const p = resolve(process.cwd(), ".env.local");
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    const val = m[2].replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceKey) {
  throw new Error(
    "Missing SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local and use the local Supabase service-role key.",
  );
}

const teacherEmail = process.env.E2E_TEACHER_EMAIL || "teacher.e2e@example.local";
const studentEmail = process.env.E2E_STUDENT_EMAIL || "student.e2e@example.local";
const password = process.env.E2E_PASSWORD || "password123";

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function assertOk(label, error) {
  if (error) {
    console.error(label, error);
    throw new Error(`${label}: ${error.message}`);
  }
}

async function ensureUser(email, role, fullName) {
  const { data: listed, error: listErr } = await supabase.auth.admin.listUsers({
    perPage: 200,
  });
  assertOk("listUsers", listErr);

  const existing = listed?.users?.find((u) => u.email === email);
  if (existing) {
    const { error } = await supabase.from("profiles").upsert({
      id: existing.id,
      email,
      full_name: fullName,
      role,
    });
    assertOk("profiles upsert existing", error);
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
  });
  assertOk("createUser", error);

  const { error: pErr } = await supabase.from("profiles").upsert({
    id: data.user.id,
    email,
    full_name: fullName,
    role,
  });
  assertOk("profiles upsert new", pErr);
  return data.user.id;
}

const teacherId = await ensureUser(teacherEmail, "teacher", "E2E Teacher");
const studentId = await ensureUser(studentEmail, "student", "E2E Student");

const courseId = "e2e00000-0000-4000-8000-000000000001";
const assignmentId = "e2e00000-0000-4000-8000-000000000002";

{
  const { error } = await supabase.from("courses").upsert({
    id: courseId,
    title: "E2E Course",
    description: "Seeded for Playwright",
    created_by: teacherId,
  });
  assertOk("courses upsert", error);
}

{
  const { error } = await supabase.from("course_members").upsert(
    [
      { course_id: courseId, user_id: teacherId, role: "teacher" },
      { course_id: courseId, user_id: studentId, role: "student" },
    ],
    { onConflict: "course_id,user_id" },
  );
  assertOk("course_members upsert", error);
}

const due = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
{
  const { error } = await supabase.from("assignments").upsert({
    id: assignmentId,
    course_id: courseId,
    title: "E2E Assignment — submit via link",
    description_md: "Paste any https link.",
    due_at: due,
    allow_late: true,
    max_score: 10,
    is_published: true,
    created_by: teacherId,
  });
  assertOk("assignments upsert", error);
}

const { data: check, error: cErr } = await supabase
  .from("assignments")
  .select("id, title, is_published")
  .eq("id", assignmentId)
  .maybeSingle();
assertOk("verify assignment", cErr);
if (!check) throw new Error("Assignment missing after seed");

console.log(
  JSON.stringify(
    {
      ok: true,
      teacherEmail,
      studentEmail,
      password,
      assignmentId,
      courseId,
      teacherId,
      studentId,
      assignment: check,
    },
    null,
    2,
  ),
);
