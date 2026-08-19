import mongoose from 'mongoose';

const UserProfileSchema = new mongoose.Schema(
  {
    clerkUserId: { type: String, required: true, unique: true, index: true, maxlength: 128 },
    name: { type: String, default: '', trim: true, maxlength: 200 },
    email: { type: String, default: '', trim: true, lowercase: true, maxlength: 320, index: true },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    address: { type: String, default: '', trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

export default mongoose.models.UserProfile || mongoose.model('UserProfile', UserProfileSchema);
