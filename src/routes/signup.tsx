import { createFileRoute } from '@tanstack/react-router';
import { AccessPreview } from '@/components/access-preview';
import { PageMeta } from '@/components/studio';
export const Route=createFileRoute('/signup')({head:()=>PageMeta('Sign up','Make room for possibility with AI Workflow Studio. Sign-up screen preview.'),component:Signup});
function Signup(){return <AccessPreview signup/>;}
