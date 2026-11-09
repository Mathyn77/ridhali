import { redirect } from 'next/navigation';

export default async function GenericPageRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (['terms', 'terms-conditions', 'terms-and-conditions'].includes(slug.toLowerCase())) {
    redirect('/article/terms');
  }
  if (['privacy', 'privacy-policy', 'privacy-and-policy'].includes(slug.toLowerCase())) {
    redirect('/article/privacy');
  }
  redirect(`/article/${slug}`);
}

