import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">WhatsApp Setup</h1>
        <p className="mt-2 text-gray-600">
          Connect your WhatsApp Business account to start automating conversations.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>WhatsApp Business API Configuration</CardTitle>
          <CardDescription>
            Enter your WhatsApp Business API credentials. These are provided by Meta after setting up
            your WhatsApp Business Account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number ID</Label>
            <Input id="phone" placeholder="e.g. 123456789012345" />
            <p className="text-sm text-gray-500">
              Found in your Meta Business Manager &gt; WhatsApp &gt; Phone Numbers
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="api-key">API Access Token</Label>
            <Input id="api-key" type="password" placeholder="Enter your permanent access token" />
            <p className="text-sm text-gray-500">
              Generate a permanent token in your Meta Business Manager settings
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="webhook">Webhook URL</Label>
            <Input id="webhook" value="https://your-domain.com/api/whatsapp/webhook" readOnly />
            <p className="text-sm text-gray-500">
              Configure this URL in your Meta Webhook settings for incoming messages
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Label htmlFor="chatbot-toggle" className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                id="chatbot-toggle"
                className="h-4 w-4 rounded border-gray-300 text-blue-600"
              />
              <span>Enable chatbot</span>
            </Label>
          </div>
          <Button>Save Configuration</Button>
        </CardContent>
      </Card>
    </div>
  )
}