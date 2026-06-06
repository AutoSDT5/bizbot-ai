import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default function TrainingPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">AI Training</h1>
        <p className="mt-2 text-gray-600">
          Train your chatbot with your business information, FAQs, products, and services.
        </p>
      </div>

      <Tabs defaultValue="business-info" className="space-y-6">
        <TabsList>
          <TabsTrigger value="business-info">Business Info</TabsTrigger>
          <TabsTrigger value="faqs">FAQs</TabsTrigger>
          <TabsTrigger value="products">Products</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
        </TabsList>

        <TabsContent value="business-info">
          <Card>
            <CardHeader>
              <CardTitle>Business Information</CardTitle>
              <CardDescription>
                Tell your chatbot about your business so it can answer general questions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="biz-name">Business Name</Label>
                <Input id="biz-name" placeholder="e.g. Joe's Plumbing" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="biz-desc">Business Description</Label>
                <textarea
                  id="biz-desc"
                  rows={4}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Describe what your business does, your hours, location, etc."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="biz-industry">Industry</Label>
                <Input id="biz-industry" placeholder="e.g. Plumbing & Maintenance" />
              </div>
              <Button>Save Business Info</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="faqs">
          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
              <CardDescription>
                Add Q&amp;A pairs that your chatbot will use to answer common customer questions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
                <p className="text-sm text-gray-500">
                  No FAQs added yet. Upload a CSV or add questions manually.
                </p>
                <Button variant="outline" className="mt-4">
                  Add FAQ
                </Button>
              </div>
              <div className="space-y-4">
                <Label>Or upload a CSV file</Label>
                <Input type="file" accept=".csv" />
                <p className="text-xs text-gray-500">
                  CSV should have columns: question, answer, category (optional)
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products">
          <Card>
            <CardHeader>
              <CardTitle>Products</CardTitle>
              <CardDescription>
                Add your products so the chatbot can answer pricing and availability questions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
                <p className="text-sm text-gray-500">
                  No products added yet.
                </p>
                <Button variant="outline" className="mt-4">
                  Add Product
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="services">
          <Card>
            <CardHeader>
              <CardTitle>Services</CardTitle>
              <CardDescription>
                Add your services with pricing and duration for appointment booking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center">
                <p className="text-sm text-gray-500">
                  No services added yet.
                </p>
                <Button variant="outline" className="mt-4">
                  Add Service
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}