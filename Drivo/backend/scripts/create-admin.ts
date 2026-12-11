import readline from 'node:readline';
import { prisma } from '../src/config/prisma';
import { normalizeEmail } from '../src/modules/auth/auth.schemas';
import { hashPassword, validatePasswordPolicy } from '../src/modules/auth/password.service';

function promptLine(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer));
  });
}

function promptPassword(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);

    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question('', (ans) => {
        rl.close();
        resolve(ans);
      });
      return;
    }

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let password = '';
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          stdout.write('\n');
          resolve(password);
          return;
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\nAborted.\n');
          process.exit(1);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (password.length > 0) {
            password = password.slice(0, -1);
            stdout.write('\b \b');
          }
          continue;
        }
        password += ch;
        stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const rawFullName = await promptLine(rl, 'Admin full name: ');
    const fullName = rawFullName.trim();
    if (fullName.length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }

    const rawEmail = await promptLine(rl, 'Admin email: ');
    const email = normalizeEmail(rawEmail);
    if (!email.includes('@')) {
      throw new Error('A valid email address is required.');
    }

    rl.close();

    const password = await promptPassword('Admin password (min 12 chars): ');
    const confirm = await promptPassword('Confirm password: ');

    if (password !== confirm) {
      throw new Error('Passwords do not match.');
    }

    validatePasswordPolicy(password, email);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error(`A user with email ${email} already exists.`);
    }

    const passwordHash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
      },
    });

    console.log('Admin account created successfully:', admin);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to create admin:', error instanceof Error ? error.message : error);
  process.exit(1);
});
