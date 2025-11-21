import createHttpError from 'http-errors';
import { User } from '../db/models/user.js';
import { Session } from '../db/models/session.js';
import crypto from 'crypto';

const ACCESS_TOKEN_LIFETIME = 15 * 60 * 1000; // 15 dakika
const REFRESH_TOKEN_LIFETIME = 30 * 24 * 60 * 60 * 1000; // 30 gün

const generateRandomToken = () => {
  return crypto.randomBytes(30).toString('base64');
};

const createSession = async (userId) => {
  const accessToken = generateRandomToken();
  const refreshToken = generateRandomToken();

  const accessTokenValidUntil = new Date(Date.now() + ACCESS_TOKEN_LIFETIME);
  const refreshTokenValidUntil = new Date(Date.now() + REFRESH_TOKEN_LIFETIME);

  return await Session.create({
    userId,
    accessToken,
    refreshToken,
    accessTokenValidUntil,
    refreshTokenValidUntil,
  });
};

export const registerUser = async (payload) => {
  const user = await User.findOne({ email: payload.email });
  if (user) throw createHttpError(409, 'Email in use');

  const newUser = await User.create(payload);

  const userObject = newUser.toObject();
  delete userObject.password;

  return userObject;
};

export const loginUser = async (email, password) => {
  const user = await User.findOne({ email });
  if (!user) {
    throw createHttpError(401, 'Invalid credentials');
  }

  const isPasswordValid = await user.checkPassword(password);
  if (!isPasswordValid) {
    throw createHttpError(401, 'Invalid credentials');
  }

  await Session.deleteOne({ userId: user._id });

  const newSession = await createSession(user._id);

  return {
    accessToken: newSession.accessToken,
    refreshToken: newSession.refreshToken,
  };
};

export const refreshSession = async (refreshToken) => {
  const session = await Session.findOne({ refreshToken });

  if (!session) {
    throw createHttpError(401, 'Session not found');
  }

  const isSessionTokenExpired =
    new Date() > new Date(session.refreshTokenValidUntil);

  if (isSessionTokenExpired) {
    throw createHttpError(401, 'Session token expired');
  }

  await Session.deleteOne({ _id: session._id });

  const newSession = await createSession(session.userId);

  return {
    accessToken: newSession.accessToken,
    refreshToken: newSession.refreshToken,
  };
};

export const logoutUser = async (refreshToken) => {
  await Session.deleteOne({ refreshToken });
};

export const findSessionByAccessToken = async (accessToken) => {
  return await Session.findOne({ accessToken });
};

export const findUserById = async (userId) => {
  return await User.findById(userId);
};
