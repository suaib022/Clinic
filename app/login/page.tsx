import BrandMark from '@/components/BrandMark';
import Link from "next/link";
import LoginForm from "./LoginForm";



export default async function LoginPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const resolvedSearchParams = await searchParams;
  const error = resolvedSearchParams?.error as string;
  const message = resolvedSearchParams?.message as string;

  return (
    <div className="login-page d-flex align-items-center justify-content-center" style={{ minHeight: "100vh", backgroundColor: "#F6FAF9" }}>
      <main className="main w-100">
        <section id="login" className="section py-5">
          <div className="container" data-aos="fade-up" data-aos-delay="100">
            <div className="row">
              <div className="col-lg-4 col-md-6 mx-auto">
                
                <div className="text-center mb-4">
                  <BrandMark as="h1" size={48} />
                </div>

                <LoginForm error={error} message={message} />
                
                
                <div className="text-center mt-4">
                   <Link href="/" className="small text-muted"><i className="bi bi-arrow-left"></i> Back to Home</Link>
                </div>
                
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
