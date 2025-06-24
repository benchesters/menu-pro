
import { redirect } from 'next/navigation';

// This page is deprecated and now redirects to the unified dashboard.
export default function ChoiceGroupsRedirectPage({ searchParams }: { searchParams: { restaurant_id?: string } }) {
    const restaurantId = searchParams.restaurant_id || '99999';
    const params = new URLSearchParams({
        restaurant_id: restaurantId,
        view: 'choices'
    });
    redirect(`/?${params.toString()}`);
}
