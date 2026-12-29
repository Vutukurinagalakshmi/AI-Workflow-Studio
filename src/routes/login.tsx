import { createFileRoute } from '@tanstack/react-router';
import { AccessPreview } from '@/components/access-preview';
import { PageMeta } from '@/components/studio';
export const Route=createFileRoute('/login')({head:()=>PageMeta('Log in','Welcome back to AI Workflow Studio. Login screen preview.'),component:Login});
function Login(){return <AccessPreview/>;}
