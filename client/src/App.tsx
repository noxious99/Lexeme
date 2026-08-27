import { ArrowRight, Rocket, Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function App() {
  return (
    <main className="bg-background text-foreground flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Badge variant="secondary" className="mb-2 w-fit">
            <Rocket /> Ready
          </Badge>
          <CardTitle>Lexeme</CardTitle>
          <CardDescription>
            Vite + React + Tailwind v4 + shadcn/ui, with lucide icons.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2">
            <Label htmlFor="q">Search</Label>
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input id="q" placeholder="Look up a word..." className="pl-9" />
            </div>
          </div>
        </CardContent>
        <CardFooter className="gap-2">
          <Button className="flex-1">Get started</Button>
          <Button variant="outline" size="icon" aria-label="Continue">
            <ArrowRight />
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}

export default App
