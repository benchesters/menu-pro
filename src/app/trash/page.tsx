
import { redirect } from 'next/navigation';
import {URLSearchParams} from 'url';

// This page is now a redirect to the unified dashboard view.
export default function TrashRedirectPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('view', 'trash');
    return redirect(`/?${newSearchParams.toString()}`);
}
