import { getDashboardData } from "@/lib/dashboard-data"
import Dashboard from "./components/Dashboard"

export default async function DashboardPage() {
  const data = await getDashboardData()
  return <Dashboard data={data} />
}
