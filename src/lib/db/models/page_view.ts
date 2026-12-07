import mongoose, { Schema } from 'mongoose';

// One running total per tracked page. `_id` is the page key: 'portfolio' or 'blog:<slug>'.
// Nothing about the visitor is stored, only the count.
export interface PageViewDoc {
	_id: string;
	views: number;
}

const PageViewSchema = new Schema<PageViewDoc>(
	{
		_id: { type: String, required: true },
		views: { type: Number, default: 0 }
	},
	{ versionKey: false, collection: 'page_views' }
);

export default (mongoose.models.PageView as mongoose.Model<PageViewDoc>) ||
	mongoose.model<PageViewDoc>('PageView', PageViewSchema);
