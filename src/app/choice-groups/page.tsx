
import { redirect } from 'next/navigation';
import {URLSearchParams} from 'url';

// This page is now a redirect to the unified dashboard view.
export default function ChoiceGroupsRedirectPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('view', 'choices');
    return redirect(`/?${newSearchParams.toString()}`);
}
