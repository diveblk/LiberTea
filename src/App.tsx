/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate, Link } from "react-router-dom";
import CustomerList from "./components/CustomerList";
import CustomerDetails from "./components/CustomerDetails";
import Reporting from "./components/Reporting";
import OrdersList from "./components/OrdersList";

export default function App() {
  return (
    <Router>
		<div className="min-h-screen bg-slate-50 text-brand-primary flex flex-col">
		  <header className="bg-brand-primary text-white py-4 px-4 shadow-md">
			<div className="max-w-6xl mx-auto flex items-center justify-between">
			  <div className="flex items-center">
				<img
				  src="/LiberTeaIcon.svg"
				  alt="LiberTea Software Logo"
				  className="h-16 w-auto brightness-0 invert"
				/>
			  </div>

			  <nav>
				<ul className="flex space-x-6 font-medium text-lg">
				  <li>
					<Link
					  to="/customers"
					  className="hover:text-brand-neutral-light transition-colors"
					>
					  Customers
					</Link>
				  </li>

				  <li>
					<Link
					  to="/reports"
					  className="hover:text-brand-neutral-light transition-colors"
					>
					  Reports
					</Link>
				  </li>
				</ul>
			  </nav>
			</div>
		  </header>

        <main className="max-w-6xl mx-auto py-8 px-4 flex-grow w-full">
          <Routes>
            <Route path="/" element={<Navigate to="/customers" replace />} />

            <Route path="/customers" element={<CustomerList />} />

            <Route
              path="/customers/:id"
              element={<CustomerDetails />}
            />

            <Route path="/reports" element={<Reporting />} />

            <Route path="/orders" element={<OrdersList />} />

            <Route
              path="*"
              element={
                <div className="text-center py-12">
                  404 - Page Not Found
                </div>
              }
            />
          </Routes>
        </main>

        <footer className="border-t border-brand-neutral-dark mt-auto py-8 text-center text-sm text-brand-secondary">
          <p>&copy; 2026 LiberTea Software. Brewed with care.</p>
        </footer>
      </div>
    </Router>
  );
}