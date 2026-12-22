import bcrypt from "bcryptjs";
import { createUser, findUserByEmail } from "./auth.repository.js";
import type { RegisterInput } from "./auth.schema.js";
import { AppError } from "../../utils/app-error.js";

export async function registerUser(input: RegisterInput) {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await findUserByEmail(normalizedEmail);

    if (existingUser) {
        throw new AppError(409, "Email already registered");
    }

    if (Buffer.byteLength(input.password, "utf8") > 72) {
        throw new AppError(400, "Password is too long");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await createUser({
        email: normalizedEmail,
        passwordHash,
    });

    return user;
}