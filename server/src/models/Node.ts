import mongoose, { Schema, Document, Types } from 'mongoose';
import type { NodeType, Position } from '@skillset/shared';

export interface INode extends Document {
  _id: Types.ObjectId;
  label: string;
  type: NodeType;
  parentId: Types.ObjectId | null;
  imageUrl: string;
  notes: string;
  position: Position;
  collapsed: boolean;
  embedding: number[];
  labelLower: string;
  createdAt: Date;
  updatedAt: Date;
}

const positionSchema = new Schema<Position>(
  {
    x: { type: Number, required: true, default: 0 },
    y: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const nodeSchema = new Schema<INode>(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    type: {
      type: String,
      required: true,
      enum: ['root', 'network', 'skill'],
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Node',
      default: null,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      default: '',
    },
    position: {
      type: positionSchema,
      required: true,
      default: () => ({ x: 0, y: 0 }),
    },
    collapsed: {
      type: Boolean,
      default: false,
    },
    embedding: {
      type: [Number],
      default: [],
      select: false,
    },
    labelLower: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
nodeSchema.index({ parentId: 1 });
nodeSchema.index({ labelLower: 1 });
nodeSchema.index({ label: 'text' });

// Pre-save hook to sync labelLower
nodeSchema.pre('save', function (next) {
  if (this.isModified('label')) {
    this.labelLower = this.label.toLowerCase();
  }
  next();
});

// Pre-findOneAndUpdate hook to sync labelLower
nodeSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate() as Record<string, unknown> | null;
  if (update && typeof update === 'object' && 'label' in update) {
    const label = update['label'] as string;
    (update as Record<string, unknown>)['labelLower'] = label.toLowerCase();
  }
  next();
});

const NodeModel = mongoose.model<INode>('Node', nodeSchema);

export default NodeModel;
