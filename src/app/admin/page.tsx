
export default function AdminPage() {
  return (
    <div className="p-4 wide:p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground">Manage your restaurant clients and platform settings here.</p>
      </div>
      <div className="border rounded-lg bg-white p-6">
        <h2 className="text-lg font-semibold">Client Management</h2>
        <p className="text-muted-foreground mt-2">
          This is where the table of onboarded restaurant clients will appear. You will be able to search, add, and edit client details like their subscription status and payment information.
        </p>
      </div>
    </div>
  );
}
