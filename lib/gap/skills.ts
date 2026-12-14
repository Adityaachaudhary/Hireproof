/**
 * Skill dictionary for the rules half of gap analysis.
 *
 * Each skill has a canonical name and the aliases it is written as in job
 * descriptions and resumes. Matching is word-boundary based and
 * case-insensitive unless `caseSensitive` is set (for words like "Go" that
 * are also ordinary English).
 *
 * Categories ("cloud", "relational databases") are satisfied by any member.
 * Keep this list focused on concrete, unambiguous technologies: anything
 * fuzzy is better left to the LLM step.
 */

export interface SkillDef {
  name: string;
  aliases: string[];
  caseSensitive?: boolean;
}

export interface CategoryDef {
  name: string;
  /** Phrases in a requirement that refer to the category. */
  triggers: string[];
  /** Canonical skill names that satisfy it. */
  members: string[];
}

export const SKILLS: SkillDef[] = [
  // Languages
  { name: "JavaScript", aliases: ["javascript", "js", "ecmascript", "es6"] },
  { name: "TypeScript", aliases: ["typescript", "ts"] },
  { name: "Python", aliases: ["python"] },
  { name: "Java", aliases: ["java"] },
  { name: "Kotlin", aliases: ["kotlin"] },
  { name: "Swift", aliases: ["Swift", "SwiftUI"], caseSensitive: true },
  { name: "Go", aliases: ["golang", "Go"], caseSensitive: true },
  { name: "Rust", aliases: ["rust"] },
  { name: "C++", aliases: ["c++", "cpp"] },
  { name: "C#", aliases: ["c#", "csharp"] },
  { name: ".NET", aliases: [".net", "dotnet", "asp.net", ".net core"] },
  { name: "Ruby", aliases: ["ruby"] },
  { name: "PHP", aliases: ["php"] },
  { name: "Scala", aliases: ["scala"] },
  { name: "Elixir", aliases: ["elixir"] },
  { name: "SQL", aliases: ["sql"] },
  { name: "HTML", aliases: ["html", "html5"] },
  { name: "CSS", aliases: ["css", "css3"] },
  // Frontend
  { name: "React", aliases: ["react", "react.js", "reactjs"] },
  { name: "Next.js", aliases: ["next.js", "nextjs"] },
  { name: "Vue", aliases: ["vue", "vue.js", "vuejs", "nuxt"] },
  { name: "Angular", aliases: ["angular", "angularjs"] },
  { name: "Svelte", aliases: ["svelte", "sveltekit"] },
  { name: "Redux", aliases: ["redux"] },
  { name: "Tailwind CSS", aliases: ["tailwind", "tailwindcss", "tailwind css"] },
  { name: "Sass", aliases: ["sass", "scss"] },
  { name: "React Native", aliases: ["react native"] },
  { name: "Flutter", aliases: ["flutter"] },
  // Backend frameworks
  { name: "Node.js", aliases: ["node.js", "nodejs", "node js"] },
  { name: "Express", aliases: ["express", "express.js", "expressjs"] },
  { name: "NestJS", aliases: ["nestjs", "nest.js"] },
  { name: "Django", aliases: ["django"] },
  { name: "Flask", aliases: ["flask"] },
  { name: "FastAPI", aliases: ["fastapi"] },
  { name: "Spring", aliases: ["spring boot", "springboot", "spring framework", "spring mvc"] },
  { name: "Ruby on Rails", aliases: ["rails", "ruby on rails"] },
  { name: "Laravel", aliases: ["laravel"] },
  // APIs & protocols
  { name: "REST", aliases: ["restful", "rest api", "rest apis", "rest services", "rest endpoints", "rest-based"] },
  { name: "GraphQL", aliases: ["graphql"] },
  { name: "gRPC", aliases: ["grpc"] },
  { name: "WebSockets", aliases: ["websocket", "websockets", "socket.io"] },
  { name: "OAuth", aliases: ["oauth", "oauth2", "openid connect", "oidc"] },
  // Databases
  { name: "PostgreSQL", aliases: ["postgresql", "postgres", "psql"] },
  { name: "MySQL", aliases: ["mysql"] },
  { name: "MariaDB", aliases: ["mariadb"] },
  { name: "SQL Server", aliases: ["sql server", "mssql"] },
  { name: "Oracle", aliases: ["oracle db", "oracle database", "pl/sql"] },
  { name: "SQLite", aliases: ["sqlite"] },
  { name: "MongoDB", aliases: ["mongodb", "mongo"] },
  { name: "Redis", aliases: ["redis"] },
  { name: "Cassandra", aliases: ["cassandra"] },
  { name: "DynamoDB", aliases: ["dynamodb"] },
  { name: "Elasticsearch", aliases: ["elasticsearch", "elastic search", "opensearch"] },
  // Messaging
  { name: "Kafka", aliases: ["kafka"] },
  { name: "RabbitMQ", aliases: ["rabbitmq"] },
  { name: "SQS", aliases: ["sqs"] },
  // Cloud & infra
  { name: "AWS", aliases: ["aws", "amazon web services", "ec2", "aws lambda"] },
  { name: "GCP", aliases: ["gcp", "google cloud", "google cloud platform"] },
  { name: "Azure", aliases: ["azure", "microsoft azure"] },
  { name: "Docker", aliases: ["docker", "dockerfile"] },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s", "eks", "gke", "aks"] },
  { name: "Terraform", aliases: ["terraform"] },
  { name: "CloudFormation", aliases: ["cloudformation"] },
  { name: "Pulumi", aliases: ["pulumi"] },
  { name: "Ansible", aliases: ["ansible"] },
  { name: "CI/CD", aliases: ["ci/cd", "ci / cd", "continuous integration", "continuous delivery", "continuous deployment"] },
  { name: "GitHub Actions", aliases: ["github actions"] },
  { name: "Jenkins", aliases: ["jenkins"] },
  { name: "GitLab CI", aliases: ["gitlab ci", "gitlab-ci"] },
  { name: "CircleCI", aliases: ["circleci"] },
  { name: "Linux", aliases: ["linux", "unix"] },
  { name: "Git", aliases: ["git"] },
  // Testing
  { name: "Jest", aliases: ["jest"] },
  { name: "Cypress", aliases: ["cypress"] },
  { name: "Playwright", aliases: ["playwright"] },
  { name: "Selenium", aliases: ["selenium"] },
  { name: "Pytest", aliases: ["pytest"] },
  // Data / ML
  { name: "Spark", aliases: ["Spark", "PySpark", "Apache Spark", "pyspark"], caseSensitive: true },
  { name: "Airflow", aliases: ["airflow"] },
  { name: "dbt", aliases: ["dbt"] },
  { name: "Snowflake", aliases: ["snowflake"] },
  { name: "BigQuery", aliases: ["bigquery"] },
  { name: "Pandas", aliases: ["pandas"] },
  { name: "NumPy", aliases: ["numpy"] },
  { name: "TensorFlow", aliases: ["tensorflow"] },
  { name: "PyTorch", aliases: ["pytorch"] },
  { name: "scikit-learn", aliases: ["scikit-learn", "sklearn"] },
  // Practices
  { name: "Microservices", aliases: ["microservices", "microservice", "micro-services"] },
  { name: "Agile", aliases: ["agile", "scrum", "kanban"] },
  { name: "Figma", aliases: ["figma"] },
];

export const CATEGORIES: CategoryDef[] = [
  {
    name: "Relational databases",
    triggers: ["relational database", "relational databases", "sql database", "sql databases", "rdbms"],
    members: ["PostgreSQL", "MySQL", "MariaDB", "SQL Server", "Oracle", "SQLite"],
  },
  {
    name: "NoSQL databases",
    triggers: ["nosql"],
    members: ["MongoDB", "Redis", "Cassandra", "DynamoDB", "Elasticsearch"],
  },
  {
    name: "Cloud platforms",
    triggers: ["cloud infrastructure", "cloud platform", "cloud platforms", "public cloud", "cloud services", "cloud provider", "cloud providers"],
    members: ["AWS", "GCP", "Azure"],
  },
  {
    name: "Containers",
    triggers: ["containers", "containerization", "containerisation", "container orchestration"],
    members: ["Docker", "Kubernetes"],
  },
  {
    name: "CI/CD",
    triggers: ["ci/cd", "continuous integration", "continuous delivery", "continuous deployment"],
    members: ["CI/CD", "GitHub Actions", "Jenkins", "GitLab CI", "CircleCI"],
  },
  {
    name: "Infrastructure as code",
    triggers: ["infrastructure as code", "iac"],
    members: ["Terraform", "CloudFormation", "Pulumi", "Ansible"],
  },
  {
    name: "Frontend frameworks",
    triggers: ["frontend framework", "frontend frameworks", "front-end framework", "front-end frameworks", "modern javascript framework", "modern javascript frameworks"],
    members: ["React", "Vue", "Angular", "Svelte", "Next.js"],
  },
  {
    name: "Message queues",
    triggers: ["message queue", "message queues", "message broker", "message brokers", "event streaming"],
    members: ["Kafka", "RabbitMQ", "SQS"],
  },
  {
    name: "Version control",
    triggers: ["version control"],
    members: ["Git"],
  },
];

const SKILL_BY_NAME = new Map(SKILLS.map((s) => [s.name, s]));

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Word-boundary pattern that copes with symbols in names ("C++", ".NET",
 * "Node.js"): a match may not be glued to letters/digits (or +, #) on
 * either side, so "Java" never matches inside "JavaScript".
 */
function aliasPattern(alias: string, caseSensitive: boolean): RegExp {
  const body = escapeRegex(alias).replace(/\\ /g, "\\s+").replace(/ /g, "\\s+");
  return new RegExp(`(?<![A-Za-z0-9+#])${body}(?![A-Za-z0-9+#])`, caseSensitive ? "" : "i");
}

const PATTERN_CACHE = new Map<string, RegExp[]>();

/** All alias patterns for a canonical skill name. */
export function patternsForSkill(name: string): RegExp[] {
  const cached = PATTERN_CACHE.get(name);
  if (cached) return cached;
  const def = SKILL_BY_NAME.get(name);
  if (!def) return [];
  const patterns = def.aliases.map((a) => aliasPattern(a, Boolean(def.caseSensitive)));
  PATTERN_CACHE.set(name, patterns);
  return patterns;
}

export function textMentionsSkill(text: string, name: string): boolean {
  return patternsForSkill(name).some((p) => p.test(text));
}

/** Canonical names of every dictionary skill mentioned in `text`, in dictionary order. */
export function findSkills(text: string): string[] {
  return SKILLS.filter((s) => textMentionsSkill(text, s.name)).map((s) => s.name);
}

/** Categories referred to in `text` (e.g. "cloud infrastructure"). */
export function findCategories(text: string): CategoryDef[] {
  return CATEGORIES.filter((c) => c.triggers.some((t) => aliasPattern(t, false).test(text)));
}
