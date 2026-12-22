import bcrypt from "bcryptjs";
import { createUser, findUserByEmail } from "./auth.repository.js";
import type { RegisterInput } from "./auth.schema.js";

export async function registerUser(input: RegisterInput) {
    const normalizedEmail = input.email.trim().toLowerCase();

   
    const existingUser = await findUserByEmail(normalizedEmail);
    if (existingUser) {
        throw new Error("EMAIL_ALREADY_EXISTS");
    }

    if (Buffer.byteLength(input.password, "utf8") > 72) {
        throw new Error("PASSWORD_TOO_LONG");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(input.password, 12);

    // Save user
    const user = await createUser({
        email: normalizedEmail,
        passwordHash,
    });

    return user;
}