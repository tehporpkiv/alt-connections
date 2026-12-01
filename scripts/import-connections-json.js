/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const COLOR_BY_LEVEL = ["yellow", "green", "blue", "purple"];

function normalizeWord(word) {
  return String(word || "")
    .trim()
    .toUpperCase();
}

function parseInputFile(fileArg) {
  if (!fileArg) {
    throw new Error("Usage: node import-connections-json.js <path-to-connections.json>");
  }
  const inputPath = path.resolve(fileArg);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }
  const raw = fs.readFileSync(inputPath, "utf8");
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) {
    throw new Error("Input JSON must be an array of boards.");
  }
  return { inputPath, data };
}

function toBoardRecord(item) {
  if (!item || typeof item !== "object") return null;
  if (!Array.isArray(item.answers) || item.answers.length !== 4) return null;

  const ordered = [...item.answers].sort((a, b) => Number(a.level) - Number(b.level));
  const groups = [];

  for (let i = 0; i < 4; i += 1) {
    const answer = ordered[i];
    if (!answer || !Array.isArray(answer.members) || answer.members.length !== 4) return null;
    const level = Number(answer.level);
    if (![0, 1, 2, 3].includes(level)) return null;

    const words = answer.members.map(normalizeWord);
    if (words.some((w) => !w)) return null;

    groups.push({
      groupIndex: i,
      label: String(answer.group || `Group ${i + 1}`).trim(),
      words,
      hiddenColor: COLOR_BY_LEVEL[level]
    });
  }

  const sourceWords = groups.flatMap((g) => g.words);
  const unique = new Set(sourceWords);
  if (sourceWords.length !== 16 || unique.size !== 16) return null;

  const dateLabel = typeof item.date === "string" ? item.date : "unknown-date";
  const title = `Imported Board ${item.id || "?"} (${dateLabel})`;
  const notes = `Imported from local connections.json board id=${item.id || "?"}, date=${dateLabel}.`;

  return {
    title,
    sourceWords,
    difficulty: "tricky",
    status: "approved",
    authorName: "Imported Dataset",
    notes,
    groups
  };
}

async function createBoard(record) {
  return prisma.speedBoard.create({
    data: {
      title: record.title,
      sourceWords: record.sourceWords,
      difficulty: record.difficulty,
      status: record.status,
      authorName: record.authorName,
      notes: record.notes,
      groups: {
        create: record.groups
      }
    }
  });
}

async function main() {
  const { inputPath, data } = parseInputFile(process.argv[2]);
  console.log(`[import] Reading ${inputPath}`);

  const existingBoards = await prisma.speedBoard.findMany({
    select: { sourceWords: true }
  });
  const existingFingerprints = new Set(
    existingBoards.map((row) => {
      const words = Array.isArray(row.sourceWords) ? row.sourceWords : [];
      return words.map(normalizeWord).sort().join("|");
    })
  );

  let created = 0;
  let skippedInvalid = 0;
  let skippedDuplicate = 0;

  for (const item of data) {
    const record = toBoardRecord(item);
    if (!record) {
      skippedInvalid += 1;
      continue;
    }

    const fingerprint = [...record.sourceWords].sort().join("|");
    if (existingFingerprints.has(fingerprint)) {
      skippedDuplicate += 1;
      continue;
    }

    await createBoard(record);
    existingFingerprints.add(fingerprint);
    created += 1;
  }

  console.log(
    `[import] Done. Created=${created}, skippedInvalid=${skippedInvalid}, skippedDuplicate=${skippedDuplicate}`
  );
}

main()
  .catch((error) => {
    console.error("[import] Failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
