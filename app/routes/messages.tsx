import { Link } from "react-router";
import type { Route } from "./+types/messages";
import { Badge, EmptyState, PageContainer, SectionHeading } from "../components/real-estate";
import { Icon } from "../components/icons";
import { getBindings } from "../lib/context.server";
import { getConversations } from "../lib/data/account.server";
import { requireUser } from "../lib/permissions.server";

export function meta({}: Route.MetaArgs) { return [{ title: "Messages — northline/property" }]; }

export async function loader({ request, context }: Route.LoaderArgs) {
	const user = await requireUser(request, getBindings(context));
	return { conversations: await getConversations(getBindings(context), user.id) };
}

export default function Messages({ loaderData }: Route.ComponentProps) {
	return <PageContainer><SectionHeading eyebrow="Your conversations" title="Messages" action={<Link to="/search" className="secondary-button">Find a property <Icon name="arrow" size={15} /></Link>} />{loaderData.conversations.length ? <div className="mt-8 space-y-1 divide-y divide-neutral-100 dark:divide-neutral-800">{loaderData.conversations.map((conversation) => <Link to={`/listing/${conversation.slug}`} key={conversation.id} className="flex items-center gap-4 py-4"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 text-xs font-medium text-white dark:bg-neutral-100 dark:text-neutral-900">{conversation.title.slice(0, 2).toUpperCase()}</div><div className="min-w-0 flex-1"><div className="flex justify-between gap-4"><p className="text-sm font-medium">{conversation.title}</p><span className="font-mono text-xs text-neutral-400">{new Date(conversation.last_message_at ?? conversation.created_at).toLocaleDateString()}</span></div><p className="mt-1 truncate text-sm text-neutral-500 dark:text-neutral-400">{conversation.last_message ?? "Conversation started"}</p></div><Badge tone="green">Open</Badge></Link>)}</div> : <div className="mt-10"><EmptyState title="Keep the conversation useful" description="Ask about the details that do not fit in a listing: light, noise, storage, and the move-in day." /></div>}</PageContainer>;
}
