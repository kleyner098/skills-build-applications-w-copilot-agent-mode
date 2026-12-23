import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError('Invalid activity', 400);
  const { userId, teamId, type, minutes } = input;
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) throw httpError('Invalid user or team ID', 400);
  if (typeof type !== 'string' || !type.trim()) throw httpError('Activity type is required', 400);
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) throw httpError('Minutes must be a positive number', 400);

  const [user, team] = await Promise.all([
    User.findById(userId),
    Team.findById(teamId),
  ]);
  if (!user) throw httpError('User not found', 404);
  if (!team) throw httpError('Team not found', 404);

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input) || typeof input.name !== 'string' || !input.name.trim()) throw httpError('Team name is required', 400);
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  if (!mascot) throw httpError('Team mascot is required', 400);

  const memberIds = Array.isArray(input.members)
    ? input.members.filter((member): member is string => typeof member === 'string' && mongoose.isValidObjectId(member))
    : [];
  const team = await Team.create({ name: input.name.trim(), mascot, members: memberIds });
  return team.toObject();
}

export async function getLeaderboard() {
  const teams = await Team.find().lean();
  const activities = await Activity.find().lean();
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + (activity.points ?? 0));
  }
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totals.get(team._id.toString()) ?? 0 }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const normalizedEmail = decodeURIComponent(userEmail).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) throw httpError('User not found', 404);

  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const goal = user.fitnessGoal?.toLowerCase();
  const activityType = recentActivity?.type?.toLowerCase();
  const focus = activityType && workouts.some((workout) => workout.focus.toLowerCase() === activityType)
    ? activityType
    : goal && workouts.some((workout) => workout.focus.toLowerCase() === goal)
      ? goal
      : workouts[0]?.focus?.toLowerCase();

  const matches = workouts
    .filter((workout) => !focus || workout.focus.toLowerCase() === focus)
    .map((workout) => ({
      ...workout,
      reason: recentActivity
        ? `Based on your recent ${recentActivity.type} activity`
        : `Matches your ${goal ?? 'current'} fitness goal`,
    }));
  return matches.length > 0 ? matches : workouts.map((workout) => ({
    ...workout,
    reason: `Matches your ${goal ?? 'current'} fitness goal`,
  }));
}

export { User };
