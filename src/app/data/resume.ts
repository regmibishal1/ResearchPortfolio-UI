/**
 * Career data shared by the About page, the /resume page and the resume
 * PDF (scripts/generate-resume-pdf.mjs), so the three never disagree.
 */

export interface TimelineItem {
  title: string
  /** School. */
  subtitle: string
  date: string
  description: string[]
}

/** One thing done in a job, with the skills it used, named in the text or not. */
export interface WorkPoint {
  text: string
  /** Names from SKILL_CATEGORIES (checked by resume.component.spec.ts). */
  skills: string[]
}

export interface Job {
  title: string
  /** Employer. */
  subtitle: string
  date: string
  points: WorkPoint[]
}

export interface Certification {
  name: string
  issuer: string
}

export const CONTACT = {
  name: 'Bishal Regmi',
  role: 'Senior Software Engineer & Data Scientist',
  location: 'Ellicott City, MD',
  email: 'contact@bishalregmi.com',
  site: 'bishalregmi.com',
  github: 'https://github.com/regmibishal1',
  linkedin: 'https://www.linkedin.com/in/bishalregmi/',
}

export const EXPERIENCE: Job[] = [
  {
    title: 'Senior Software Engineer',
    subtitle: 'T. Rowe Price',
    date: 'Dec 2026 - Present',
    points: [
      {
        text: 'Designed an AI-assisted order warning service from scratch (design stage), with deterministic rules at its core that check orders at the start of the flow instead of late in the order management system, to cut repeated amend-and-review cycles',
        skills: [],
      },
      {
        text: 'Scoped AI, on Amazon Bedrock and AgentCore, to where rules fall short: custom warnings, checking that an order matches what was requested, and spotting warnings that fire too often or get ignored, so those that remain are meaningful',
        skills: ['AWS', 'Amazon Bedrock', 'Bedrock AgentCore'],
      },
      {
        text: 'Planned its guardrails and LLM-as-a-judge evaluations in Arize Phoenix, run from GitLab pipelines on each merge',
        skills: [
          'Amazon Bedrock',
          'Bedrock AgentCore',
          'Arize Phoenix',
          'LLM Evaluation',
          'GitLab CI/CD',
        ],
      },
      {
        text: 'Build with AI tooling every day, including AWS Kiro, and share the on-call rotation for the production trading systems my team owns',
        skills: ['AWS Kiro', 'AI Coding Agents'],
      },
    ],
  },
  {
    title: 'Software Engineer',
    subtitle: 'T. Rowe Price',
    date: 'Dec 2022 - Dec 2026',
    points: [
      {
        text: 'One of 3 engineers on a tiger team that connected our order systems to a large third-party platform the firm is piloting, going from cloud onboarding to live in production within a few weeks',
        skills: ['AWS', 'S3', 'Apigee'],
      },
      {
        text: 'Set up data flow in both directions: S3 for large batches and APIs behind an Apigee proxy for real-time requests, using Fargate, Lambda, IAM roles, VPC endpoints, and endpoint services',
        skills: [
          'AWS',
          'S3',
          'Apigee',
          'Fargate',
          'Lambda',
          'IAM',
          'VPC & PrivateLink',
          'SNS',
          'SQS',
        ],
      },
      {
        text: 'Modernized legacy .NET services along the way with Polly, Autofac, xUnit, GitLab CI/CD, OpenTelemetry, Grafana, and Splunk',
        skills: [
          'C#',
          '.NET 8/10',
          'Polly',
          'Autofac',
          'xUnit',
          'GitLab CI/CD',
          'OpenTelemetry',
          'Prometheus',
          'Grafana',
          'Splunk',
          'PostgreSQL',
          'SQL Server',
          'SQL',
        ],
      },
      {
        text: 'Led an order modeling refactor across 10+ repositories and 7 .NET microservices, rolled out with zero trading disruptions',
        skills: ['C#', '.NET 8/10'],
      },
      {
        text: 'Drove the platform-wide move to a gRPC reference data service, retiring 2 legacy data providers and cutting cross-service latency by 30%; built the Python parity testing framework that caught production-breaking regressions before rollout',
        skills: ['gRPC', 'C#', '.NET 8/10', 'Python'],
      },
      {
        text: 'Unified multiple business entities and asset types in one order modeling system, cutting trade modeling errors by ~80%',
        skills: [],
      },
      {
        text: 'Built a Prophet cash forecasting tool for hundreds of accounts with billions in cash flows, replacing manual calculations',
        skills: ['Python', 'Time Series Forecasting'],
      },
      {
        text: 'Owned a React observability SPA for trade entry and a Python smoke test that cut failure detection from 1+ hour to under 2 minutes',
        skills: ['React', 'Python', 'AWS', 'Lambda'],
      },
    ],
  },
  {
    title: 'Associate Software Engineer',
    subtitle: 'T. Rowe Price (Rotation Program)',
    date: 'Jun 2021 - Dec 2022',
    points: [
      {
        text: 'Built internal support tooling and a monitoring UI for financial data ingestion into the Charles River trading system using C# and Blazor, integrating with AWS Lambda, S3, and DynamoDB to surface stale data before market open and reduce trade errors',
        skills: ['C#', 'AWS', 'Lambda', 'S3', 'DynamoDB'],
      },
      {
        text: 'Built data pipelines that added financial data sources to the trading system and improved coverage across asset types',
        skills: [],
      },
    ],
  },
]

export const EDUCATION: TimelineItem[] = [
  {
    title: 'M.P.S. Data Science & Analytics',
    subtitle: 'University of Maryland, College Park',
    date: 'Aug 2021 - Aug 2023',
    description: ['GPA: 4.0'],
  },
  {
    title: 'B.S. Computer Science, Summa Cum Laude',
    subtitle: 'University of Maryland, Baltimore County',
    date: 'Aug 2018 - May 2021',
    description: ['GPA: 4.0'],
  },
]

export const CERTIFICATIONS: Certification[] = [
  { name: 'AWS Certified Solutions Architect - Associate', issuer: 'Amazon Web Services' },
]

/** The line under the name on the Home hero. */
export const SUMMARY =
  'Building scalable applications and extracting insights from data. Focused on full-stack development, machine learning, and distributed systems.'

/** Where the build writes the resume PDF (scripts/generate-resume-pdf.mjs). */
export const RESUME_PDF = 'bishal-regmi-resume.pdf'
