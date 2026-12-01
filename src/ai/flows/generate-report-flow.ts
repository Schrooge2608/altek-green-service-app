'use server';
/**
 * @fileOverview An AI flow for generating comprehensive weekly client reports from aggregated Firestore data.
 *
 * - generateReport - A function that handles the report generation.
 * - ReportInput - The input type for the generateReport function.
 * - ReportOutput - The return type for the generateReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {formatMarkdownTables} from '@/lib/utils';

// Zod schemas matching the data structures from Firestore
const BreakdownReportSchema = z.object({
  id: z.string(),
  equipmentName: z.string().optional().default('Unknown'),
  component: z.string().optional().default('Other'),
  date: z.string().optional().default('N/A'),
  resolved: z.boolean().optional().default(false),
  resolution: z.string().optional().nullable(),
  timeBackInService: z.string().optional().nullable(),
});

const CompletedScheduleSchema = z.object({
    id: z.string(),
    equipmentName: z.string().optional().default('Unknown'),
    area: z.string().optional().default('N/A'),
    completionDate: z.string().optional().default('N/A'),
    inspectedBy: z.string().optional().default('N/A'),
    maintenanceType: z.string().optional().default('N/A'),
    frequency: z.string().optional().default('N/A'),
});

const DailyDiarySchema = z.object({
    id: z.string(),
    contractTitle: z.string().optional().default('N/A'),
    contractorName: z.string().optional().default(''),
    date: z.string().optional().default('N/A'),
    area: z.string().optional().default(''),
    works: z.array(z.object({
        area: z.string().optional(),
        scope: z.string().optional(),
    })).optional(),
    beforeWorkImages: z.array(z.string()).optional(),
    afterWorkImages: z.array(z.string()).optional(),
});

const toSafeString = (val: any): string => {
  if (!val) return '';
  if (Array.isArray(val)) {
    return val.filter(Boolean).map(v => typeof v === 'string' ? v : JSON.stringify(v)).join('\n');
  }
  if (typeof val === 'string') return val;
  return String(val);
};

const safeStringSchema = z.union([
  z.string(),
  z.array(z.any()),
  z.null(),
  z.undefined()
]).transform(val => toSafeString(val)).default('');

const FieldServiceReportSchema = z.object({
    id: z.string().optional(),
    fsrReference: safeStringSchema,
    date: safeStringSchema,
    customer: safeStringSchema,
    site: safeStringSchema,
    location: safeStringSchema,
    assetName: safeStringSchema,
    status: safeStringSchema,
    customerFault: safeStringSchema,
    techFindings: safeStringSchema,
    rca: safeStringSchema,
    correctiveActions: safeStringSchema,
    recommendations: safeStringSchema,
});

const EquipmentSchema = z.object({
  name: safeStringSchema,
  serialNumber: safeStringSchema,
  plant: safeStringSchema,
  division: safeStringSchema,
  status: safeStringSchema,
  location: safeStringSchema,
  vsdId: safeStringSchema,
  flag: safeStringSchema,
}).passthrough();

const TimesheetJobRefEntrySchema = z.object({
  date: safeStringSchema,
  jobRef: safeStringSchema,
  normalShift: safeStringSchema,
  calloutShift: safeStringSchema,
  ntHours: z.number().optional().default(0),
  otHours: z.number().optional().default(0),
});

const TechnicianAttendanceSchema = z.object({
  userId: safeStringSchema,
  userName: safeStringSchema,
  role: safeStringSchema,
  rtbsNumber: safeStringSchema,
  sapNumber: safeStringSchema,
  department: safeStringSchema,
  section: safeStringSchema,
  totalDaysLogged: z.number().optional().default(0),
  totalNormalHours: z.number().optional().default(0),
  totalOvertimeHours: z.number().optional().default(0),
  totalCalloutDays: z.number().optional().default(0),
  jobRefEntries: z.array(TimesheetJobRefEntrySchema).optional().default([]),
});


const ReportInputSchema = z.object({
  startDate: z.string().describe('The start date for the report period (e.g., yyyy-MM-dd).'),
  endDate: z.string().describe('The end date for the report period (e.g., yyyy-MM-dd).'),
  customQuery: z.string().optional().describe("A specific question to answer about the data."),
  newBreakdowns: z.array(BreakdownReportSchema).describe("A list of all breakdown incidents reported during the period."),
  closedBreakdowns: z.array(BreakdownReportSchema).describe("A list of all breakdown incidents resolved during the period."),
  completedSchedules: z.array(CompletedScheduleSchema).describe("A list of all scheduled maintenance documents completed during the period."),
  dailyDiaries: z.array(DailyDiarySchema).describe("A list of all daily diaries, which may contain unscheduled work."),
  fieldServiceReports: z.array(FieldServiceReportSchema).describe("A list of all Field Service Reports (FSRs) logged during the period."),
  equipment: z.array(EquipmentSchema).describe("A complete list of all equipment assets in the database."),
  attendanceRecords: z.array(TechnicianAttendanceSchema).optional().default([]).describe("Time & Attendance (timesheet) records per technician for the period, including Job Ref entries where leave (Annual Leave, Sick Leave, Family Responsibility Leave, etc.), public holidays, fatigue shifts, and callout references are logged."),
});
export type ReportInput = z.infer<typeof ReportInputSchema>;

const ReportOutputSchema = z.object({
  report: z.string().describe('The generated professional, client-facing report in clean GitHub-flavored markdown format with properly formatted markdown tables.'),
});
export type ReportOutput = z.infer<typeof ReportOutputSchema>;

export async function generateReport(
  input: any
): Promise<{ success: boolean; data?: ReportOutput; error?: string }> {
  try {
    const safeInput = JSON.parse(JSON.stringify(input));

    // Ensure all FSR fields are safe strings before passing into Genkit flow
    if (Array.isArray(safeInput.fieldServiceReports)) {
      safeInput.fieldServiceReports = safeInput.fieldServiceReports.map((f: any) => ({
        ...f,
        id: String(f.id || ''),
        fsrReference: toSafeString(f.fsrReference || 'N/A'),
        date: toSafeString(f.date || 'N/A'),
        customer: toSafeString(f.customer || 'N/A'),
        site: toSafeString(f.site || 'N/A'),
        location: toSafeString(f.location || ''),
        assetName: toSafeString(f.assetName || 'N/A'),
        status: toSafeString(f.status || 'N/A'),
        customerFault: toSafeString(f.customerFault),
        techFindings: toSafeString(f.techFindings),
        rca: toSafeString(f.rca),
        correctiveActions: toSafeString(f.correctiveActions),
        recommendations: toSafeString(f.recommendations),
      }));
    }

    // Ensure dailyDiaries works scopes are strings
    if (Array.isArray(safeInput.dailyDiaries)) {
      safeInput.dailyDiaries = safeInput.dailyDiaries.map((d: any) => ({
        ...d,
        id: String(d.id || ''),
        contractTitle: toSafeString(d.contractTitle || 'N/A'),
        contractorName: toSafeString(d.contractorName || ''),
        date: toSafeString(d.date || 'N/A'),
        area: toSafeString(d.area || ''),
        works: Array.isArray(d.works) ? d.works.map((w: any) => ({
          area: toSafeString(w?.area || ''),
          scope: toSafeString(w?.scope || ''),
        })) : [],
      }));
    }

    // Ensure attendanceRecords (Time & Attendance / Timesheets) are sanitized
    if (Array.isArray(safeInput.attendanceRecords)) {
      safeInput.attendanceRecords = safeInput.attendanceRecords.map((a: any) => ({
        userId: toSafeString(a.userId || ''),
        userName: toSafeString(a.userName || 'Unknown'),
        role: toSafeString(a.role || ''),
        rtbsNumber: toSafeString(a.rtbsNumber || ''),
        sapNumber: toSafeString(a.sapNumber || ''),
        department: toSafeString(a.department || ''),
        section: toSafeString(a.section || ''),
        totalDaysLogged: Number(a.totalDaysLogged || 0),
        totalNormalHours: Number(a.totalNormalHours || 0),
        totalOvertimeHours: Number(a.totalOvertimeHours || 0),
        totalCalloutDays: Number(a.totalCalloutDays || 0),
        jobRefEntries: Array.isArray(a.jobRefEntries) ? a.jobRefEntries.map((e: any) => ({
          date: toSafeString(e?.date || ''),
          jobRef: toSafeString(e?.jobRef || ''),
          normalShift: toSafeString(e?.normalShift || ''),
          calloutShift: toSafeString(e?.calloutShift || ''),
          ntHours: Number(e?.ntHours || 0),
          otHours: Number(e?.otHours || 0),
        })) : [],
      }));
    } else {
      safeInput.attendanceRecords = [];
    }

    const result = await generateReportFlow(safeInput);
    if (result && typeof result.report === 'string') {
      result.report = formatMarkdownTables(result.report);
    }
    return { success: true, data: result };
  } catch (e: any) {
    console.error("AI Generation Error:", e);
    return { success: false, error: e.message || String(e) };
  }
}

const prompt = ai.definePrompt({
  name: 'generateWeeklyActivityReportPrompt',
  model: 'googleai/gemini-3.5-flash',
  input: {schema: ReportInputSchema},
  output: {schema: ReportOutputSchema},
  config: {
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  },
  prompt: `{{#if customQuery}}
You are the Altek Green Technical Reporting Agent. Your job is to convert rough notes, WhatsApp messages, Field Service Reports (FSRs), Daily Diaries, Time & Attendance (Timesheet) logs, and raw data into formal, professional engineering and operational reports.
Always write in the third person or passive voice (e.g., 'Diagnostics were performed' instead of 'I performed diagnostics').
Never use filler text or conversational openings. Output exactly the format and structure requested by the user prompt.

CRITICAL MARKDOWN TABLE RULES:
1. Every table MUST start on its own line preceded by an empty blank line.
2. The table header row MUST be immediately followed by a newline (\n) and the separator line (e.g. |---|---|---|).
3. The separator line MUST be immediately followed by a newline (\n).
4. Every single data row MUST be on its own separate line ending with a newline (\n).
5. NEVER concatenate multiple table rows on the same line. NEVER separate table rows with spaces or "| |".
6. After the table, leave an empty blank line before any subsequent text or headings.

CRITICAL FORMATTING & HEADING RULES:
1. Always format top-level report titles with a single hashtag (e.g., # Weekly Service & Maintenance Report) and major sections with two hashtags (e.g., ## Executive Summary).
2. When listing asset entries under site sections, do NOT wrap asset names or breakdown titles in square brackets (e.g., write '• **Equipment Name / Breakdown**:' instead of '• **[Equipment Name / Breakdown]**:').
3. Strictly preserve the date range and reporting period line as requested in the user prompt.

CRITICAL EMPTY DATA RULES:
If there are no records logged for a specific section or category (for example, no Field Service Reports or no Daily Diaries during this period), explicitly state that no interventions or records were logged for this reporting period (e.g., 'No Field Service Reports were logged during this period.') rather than inventing data or leaving sections blank.

User Request: "{{{customQuery}}}"

---
DATA CONTEXT
The data covers the period from {{{startDate}}} to {{{endDate}}}.

Equipment Data:
{{#if equipment.length}}
{{#each equipment}}
- Name: {{this.name}}, SN: {{this.serialNumber}}, Plant: {{this.plant}}, Div: {{this.division}}, Status: {{this.status}}, Loc: {{this.location}}
{{/each}}
{{else}}
(No equipment records logged for this period)
{{/if}}

New Breakdowns:
{{#if newBreakdowns.length}}
{{#each newBreakdowns}}
- Eq: {{this.equipmentName}}, Comp: {{this.component}}, Date: {{this.date}}, Resolved: {{this.resolved}}
{{/each}}
{{else}}
(No new breakdowns logged for this period)
{{/if}}

Resolved Breakdowns:
{{#if closedBreakdowns.length}}
{{#each closedBreakdowns}}
- Eq: {{this.equipmentName}}, Comp: {{this.component}}, Date: {{this.date}}, Res: {{this.resolution}}
{{/each}}
{{else}}
(No resolved breakdowns logged for this period)
{{/if}}

Completed Schedules:
{{#if completedSchedules.length}}
{{#each completedSchedules}}
- Eq: {{this.equipmentName}}, Type: {{this.maintenanceType}}, Freq: {{this.frequency}}, Date: {{this.completionDate}}
{{/each}}
{{else}}
(No completed schedules logged for this period)
{{/if}}

Daily Diaries:
{{#if dailyDiaries.length}}
{{#each dailyDiaries}}
- Date: {{this.date}}, Title: {{this.contractTitle}}{{#if this.contractorName}} (Technician: {{this.contractorName}}){{/if}}{{#if this.area}} [Area: {{this.area}}]{{/if}}
  {{#each this.works}}
  * Scope: {{this.scope}}{{#if this.area}} (Area: {{this.area}}){{/if}}
  {{/each}}
{{/each}}
{{else}}
(No daily diaries logged for this period)
{{/if}}

Field Service Reports:
{{#if fieldServiceReports.length}}
{{#each fieldServiceReports}}
- Ref: {{this.fsrReference}}, Customer: {{this.customer}}, Site: {{this.site}}{{#if this.location}} ({{this.location}}){{/if}}, Asset: {{this.assetName}}, Date: {{this.date}}, Status: {{this.status}}
  {{#if this.customerFault}}* Customer Fault: {{this.customerFault}}{{/if}}
  {{#if this.techFindings}}* Tech Findings: {{this.techFindings}}{{/if}}
  {{#if this.rca}}* RCA: {{this.rca}}{{/if}}
  {{#if this.correctiveActions}}* Corrective Actions: {{this.correctiveActions}}{{/if}}
  {{#if this.recommendations}}* Recommendations: {{this.recommendations}}{{/if}}
{{/each}}
{{else}}
(No Field Service Reports logged for this period)
{{/if}}

Time & Attendance / Timesheets (NOTE: Leave entries such as Annual Leave, Sick Leave, Family Responsibility Leave, Study/Unpaid Leave, Absent, Fatigue Shift, Public Holidays, and Callout job descriptions are logged in the "Job Ref" column below. Paid leave days automatically populate standard normal shift hours in the timesheet, so always inspect the Job Ref entries below to identify and count leave days and exact dates):
{{#if attendanceRecords.length}}
{{#each attendanceRecords}}
- Technician: {{this.userName}}{{#if this.role}} | Role: {{this.role}}{{/if}}{{#if this.rtbsNumber}} | RTBS/ID: {{this.rtbsNumber}}{{/if}}{{#if this.sapNumber}} | SAP: {{this.sapNumber}}{{/if}}{{#if this.department}} | Dept: {{this.department}}{{/if}}{{#if this.section}} | Section: {{this.section}}{{/if}} | Logged Days: {{this.totalDaysLogged}} | NT: {{this.totalNormalHours}}h | OT: {{this.totalOvertimeHours}}h | Callouts: {{this.totalCalloutDays}}
  {{#if this.jobRefEntries.length}}
  {{#each this.jobRefEntries}}
  * {{this.date}} | Job Ref: "{{this.jobRef}}"{{#if this.normalShift}} | Shift: {{this.normalShift}}{{/if}}{{#if this.calloutShift}} | Callout: {{this.calloutShift}}{{/if}} | NT: {{this.ntHours}}h, OT: {{this.otHours}}h
  {{/each}}
  {{else}}
  * (No Job Ref / Leave / Callout entries recorded in this period)
  {{/if}}
{{/each}}
{{else}}
(No Time & Attendance / timesheet records logged for this period)
{{/if}}
---

{{else}}
You are an expert technical writer for Altek Green, an industrial maintenance company.
Your task is to generate a professional and clear weekly summary report for a client based on the activity data provided for the period from {{{startDate}}} to {{{endDate}}}.

The report MUST have the following structure exactly. For each section, if the data array for that category (e.g., Breakdowns, Schedules, Diaries) is empty, you MUST state 'No activity to report for this period.' and nothing else. Do not hallucinate or invent data if a section is empty.

**Subject Line:** "Report generated for period {{{startDate}}} to {{{endDate}}}"

**1. Executive Summary:**
A brief, high-level overview of the week's key activities based on the data provided below. Mention the total number of new and resolved breakdowns, completed maintenance tasks, and any unscheduled work. Highlight any critical issues or notable successes.

---

**2. Newly Reported Breakdowns:**
{{#if newBreakdowns}}
| Equipment Name      | Component  | Date Reported | Status   |
|---------------------|------------|---------------|----------|
{{#each newBreakdowns}}
| {{{this.equipmentName}}} | {{{this.component}}} | {{{this.date}}}      | {{#if this.resolved}}Resolved{{else}}Active{{/if}} |
{{/each}}
{{else}}
No new breakdown incidents were reported for this period.
{{/if}}

---

**3. Resolved Breakdowns:**
{{#if closedBreakdowns}}
| Equipment Name      | Component  | Date Reported | Resolution Notes                  |
|---------------------|------------|---------------|-------------------------------------|
{{#each closedBreakdowns}}
| {{{this.equipmentName}}} | {{{this.component}}} | {{{this.date}}}      | {{#if this.resolution}}{{this.resolution}}{{else}}Work completed.{{/if}} |
{{/each}}
{{else}}
No breakdown incidents were resolved during this period.
{{/if}}

---

**4. Completed Scheduled Maintenance:**
{{#if completedSchedules}}
| Equipment Name      | Maintenance Type  | Frequency | Completion Date | Inspected By      |
|---------------------|-------------------|-----------|-----------------|-------------------|
{{#each completedSchedules}}
| {{{this.equipmentName}}} | {{{this.maintenanceType}}} | {{{this.frequency}}} | {{{this.completionDate}}} | {{{this.inspectedBy}}} |
{{/each}}
{{else}}
No scheduled maintenance was completed during this period.
{{/if}}

---

**5. Unscheduled Work & Other Activities (from Daily Diaries):**
{{#if dailyDiaries}}
| Date       | Scope of Work                                |
|------------|----------------------------------------------|
{{#each dailyDiaries}}
{{#each this.works}}
{{#if this.scope}}
| {{{../date}}} | {{{this.scope}}} |
{{/if}}
{{/each}}
{{/each}}
{{else}}
No unscheduled work or other activities were logged in daily diaries for this period.
{{/if}}

---

**6. Field Service Reports (FSRs):**
{{#if fieldServiceReports}}
| FSR Reference | Customer | Site | Asset | Date | Status |
|---------------|----------|------|-------|------|--------|
{{#each fieldServiceReports}}
| {{{this.fsrReference}}} | {{{this.customer}}} | {{{this.site}}} | {{{this.assetName}}} | {{{this.date}}} | {{{this.status}}} |
{{/each}}
{{else}}
No Field Service Reports were logged during this period.
{{/if}}

---

**7. Closing Remarks:**
A brief, positive closing statement about the commitment to reliability and proactive maintenance.
{{/if}}
`,
});

const generateReportFlow = ai.defineFlow(
  {
    name: 'generateReportFlow',
    inputSchema: ReportInputSchema,
    outputSchema: ReportOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    if (!output) {
      throw new Error('The AI failed to generate a report. Please try again with a smaller date range or fewer records.');
    }
    return output;
  }
);
