import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { JwtStrategy } from "@/auth/jwt.strategy";
import { User } from "@/auth/schema";
import UsersRepository from "@/auth/user.repository";

const payload = {
  id: "0b0e4c0e-6a0f-4b53-9d5e-0e0a4a8d1c11",
  name: "Alice",
  email: "alice@example.com",
};

describe("JwtStrategy", () => {
  const findById = jest.fn();
  const usersRepository = { findById } as unknown as UsersRepository;
  const configService = {
    get: jest.fn().mockReturnValue("test-secret"),
  } as unknown as ConfigService;
  let strategy: JwtStrategy;

  beforeEach(() => {
    findById.mockReset();
    strategy = new JwtStrategy(usersRepository, configService);
  });

  it("should load the user by the id claim of the token", async () => {
    const user = { id: payload.id, name: payload.name } as User;
    findById.mockResolvedValue(user);

    await expect(strategy.validate(payload)).resolves.toBe(user);
    expect(findById).toHaveBeenCalledTimes(1);
    expect(findById).toHaveBeenCalledWith(payload.id);
  });

  it("should throw 401 when no user has that id", async () => {
    findById.mockResolvedValue(null);

    await expect(strategy.validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it("should throw 401 for a token without an id claim", async () => {
    const { id: _id, ...withoutId } = payload;

    await expect(
      strategy.validate(withoutId as typeof payload),
    ).rejects.toThrow(UnauthorizedException);
    expect(findById).not.toHaveBeenCalled();
  });
});
