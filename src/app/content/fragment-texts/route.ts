import { readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parse } from 'yaml';

// One static response at startup, while the source files remain individually
// editable and available to the player at their original public paths.
export const dynamic = 'force-static';

export function GET() {
  const content = join(process.cwd(), 'public', 'content');
  const root = realpathSync(join(content, 'texts'));
  const { books } = parse(readFileSync(join(content, 'books.yaml'), 'utf8'));
  const entries = new Map<string, string>();
  for (const book of books) {
    for (const { textFile } of book.fragments) {
      const file = realpathSync(join(root, textFile));
      if (!file.startsWith(root + sep)) throw new Error('Invalid fragment path');
      entries.set(textFile, readFileSync(file, 'utf8'));
    }
  }
  return Response.json(Object.fromEntries(entries));
}
