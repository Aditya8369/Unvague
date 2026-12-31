export interface SampleRequest {
  id: string;
  title: string;
  subtitle: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'sample-vague-website',
    title: 'Vague Website',
    subtitle: 'Short & ambiguous',
    text: 'Hey! Can you build a modern website quickly for our new consultancy? We want it to look clean and simple.',
  },
  {
    id: 'sample-negated-store',
    title: 'Store w/ Exclusions',
    subtitle: 'Negation & partial scope',
    text: 'We need a 5-page landing page and contact form for our bakery by March 15, 2026. No payment gateway needed and we do not need user authentication. Budget is $3,500.',
  },
  {
    id: 'sample-repeated-saas',
    title: 'SaaS Dashboard',
    subtitle: 'Repeated terms & mixed clarity',
    text: 'Looking for a modern web app with an admin panel and stripe integration. Needs to be modern, user-friendly, and delivered ASAP. We will provide the copy and images, and want it deployed to Vercel.',
  },
];
