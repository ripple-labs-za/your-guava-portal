import { Pencil, Save } from '@/components/ui/glyphs'
import { timezoneEditabilityHint } from '@/lib/timezones'
import { CafeTimezoneField } from '@/components/settings/CafeTimezoneField'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { type useSettingsEditor } from '@/pages/settings/useSettingsEditor'
import { CAFE_NAME_MIN, CAFE_NAME_MAX, StatusBanner, ZA_PROVINCES } from '@/pages/settings/cafeSettings'

export function CafeDetails({ model }: { model: ReturnType<typeof useSettingsEditor> }) {
  const {
    isOwner, loaded, cafeName, setCafeName, cafeAddress, setCafeAddress, cafeAddressLine2,
    setCafeAddressLine2, cafeSuburb, setCafeSuburb, cafeCity, setCafeCity, cafePostalCode,
    setCafePostalCode, cafeProvince, setCafeProvince, cafeCountry, setCafeCountry, cafeLatitude,
    setCafeLatitude, cafeLongitude, setCafeLongitude, cafeTimezone, setCafeTimezone, cafeState,
    cafeError, cafeNameInvalid, setCafeNameInvalid, isEditingCafe, setIsEditingCafe,
    handleCafeSave, handleCafeCancel,
  } = model
  return (
    <>
      <Card className="settings-panel settings-cafe">
        <CardHeader>
          <div className="settings-heading">
            <CardTitle>Café Details</CardTitle>
            {isOwner && !isEditingCafe && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingCafe(true)}
                disabled={!loaded}
                aria-label="Edit cafe details"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isEditingCafe ? (
            <form tabIndex={-1} aria-label="Cafe details" id="cafe-editor" onSubmit={handleCafeSave} className="space-y-5 pb-4" noValidate>
              {model.searchParams.get('from') === 'first-import' && !cafeNameInvalid ? (
                <div className="space-y-1.5">
                  <Label htmlFor="cafe-city">City (used for weather)</Label>
                  <Input id="cafe-city" autoComplete="address-level2" value={cafeCity}
                    onChange={(e) => setCafeCity(e.target.value)} placeholder="Cape Town" />
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="cafe-name">Cafe Name</Label>
                    <Input
                      id="cafe-name"
                      value={cafeName}
                      onChange={(e) => {
                        setCafeName(e.target.value)
                        if (cafeNameInvalid) setCafeNameInvalid(false)
                      }}
                      placeholder="The Good Bean"
                      aria-invalid={cafeNameInvalid || undefined}
                      aria-describedby={cafeNameInvalid ? 'cafe-name-error' : undefined}
                    />
                    {cafeNameInvalid && (
                      <p id="cafe-name-error" role="alert" className="text-xs text-danger">
                        Cafe name must be between {CAFE_NAME_MIN} and {CAFE_NAME_MAX} characters.
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs uppercase tracking-wider text-muted font-medium">Address</p>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="cafe-address">Street Address</Label>
                        <Input id="cafe-address" value={cafeAddress} onChange={(e) => setCafeAddress(e.target.value)} placeholder="123 Long Street" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="cafe-address-line2">
                          Apartment, suite, floor <span className="text-muted font-normal">(optional)</span>
                        </Label>
                        <Input id="cafe-address-line2" value={cafeAddressLine2} onChange={(e) => setCafeAddressLine2(e.target.value)} placeholder="Shop 4, Ground Floor" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="cafe-city">City (used for weather)</Label>
                          <Input id="cafe-city" value={cafeCity} onChange={(e) => setCafeCity(e.target.value)} placeholder="Cape Town" />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="cafe-province">Province</Label>
                          <select
                            id="cafe-province"
                            value={cafeProvince}
                            onChange={(e) => setCafeProvince(e.target.value)}
                            className="flex h-9 w-full rounded-lg border border-border bg-sheet px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                          >
                            <option value="">Select a province</option>
                            {ZA_PROVINCES.map((province) => (
                              <option key={province} value={province}>{province}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="cafe-suburb">Suburb</Label>
                          <Input id="cafe-suburb" value={cafeSuburb} onChange={(e) => setCafeSuburb(e.target.value)} placeholder="Sea Point" />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="cafe-postal-code">Postal Code</Label>
                          <Input id="cafe-postal-code" value={cafePostalCode} onChange={(e) => setCafePostalCode(e.target.value)} placeholder="8005" inputMode="numeric" />
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                          <Label htmlFor="cafe-country">Country</Label>
                          <Input id="cafe-country" value={cafeCountry} onChange={(e) => setCafeCountry(e.target.value)} placeholder="South Africa" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted font-medium">Forecast coordinates (optional)</p>
                      {/* Since F-2 the weather is looked up by the cafe's city when these are blank,
                          so they are an optional refinement and the city is what matters. */}
                      <p className="mt-1 text-xs text-muted">
                        Weather uses your city when coordinates are blank. Enter both to pinpoint your café.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="cafe-latitude">Latitude</Label>
                        <Input
                          id="cafe-latitude"
                          type="number"
                          inputMode="decimal"
                          min="-90"
                          max="90"
                          step="any"
                          value={cafeLatitude}
                          onChange={(e) => setCafeLatitude(e.target.value)}
                          placeholder="-33.9249"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="cafe-longitude">Longitude</Label>
                        <Input
                          id="cafe-longitude"
                          type="number"
                          inputMode="decimal"
                          min="-180"
                          max="180"
                          step="any"
                          value={cafeLongitude}
                          onChange={(e) => setCafeLongitude(e.target.value)}
                          placeholder="18.4241"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <CafeTimezoneField value={cafeTimezone} editable={loaded?.timezoneEditable === true} onChange={setCafeTimezone} />

              <StatusBanner state={cafeState} error={cafeError} />
              <Separator />
              <div className="settings-cafe-actions flex flex-wrap items-center justify-end gap-2 pb-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleCafeCancel}
                  disabled={cafeState === 'saving'}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={cafeState === 'saving'}>
                  <Save className="w-3.5 h-3.5" />
                  {cafeState === 'saving' ? 'Saving...' : 'Save Cafe Details'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="settings-profile">
              <div className="settings-identity">
                <img src="/art/cafe-front.svg" alt="" width="130" height="101" />
                <h2>{cafeName.replace(/ · /g, '\u00a0· ') || 'Your café'}</h2>
              </div>
              <dl>
                <div>
                  <dt>Address</dt>
                  <dd>
                    {cafeAddress && <p>{cafeAddress}</p>}
                    {cafeAddressLine2 && <p>{cafeAddressLine2}</p>}
                    {(cafeSuburb || cafeCity || cafePostalCode) && (
                      <p>{[cafeSuburb, cafeCity, cafePostalCode].filter(Boolean).join(', ')}</p>
                    )}
                    {(cafeProvince || cafeCountry) && <p>{[cafeProvince, cafeCountry].filter(Boolean).join(', ')}</p>}
                    {![cafeAddress, cafeAddressLine2, cafeSuburb, cafeCity, cafePostalCode, cafeProvince, cafeCountry].some(Boolean) && 'No address saved'}
                  </dd>
                </div>
                <div>
                  <dt>Weather location</dt>
                  <dd>
                    {cafeLatitude && cafeLongitude
                      ? <><span>{cafeLatitude}</span>, <span>{cafeLongitude}</span></>
                      : cafeCity ? 'By city' : 'No city saved'}
                  </dd>
                </div>
                <div>
                  <dt>Timezone</dt>
                  <dd>{cafeTimezone || 'Not set'}</dd>
                </div>
              </dl>
              {loaded && <p className="settings-hint">{timezoneEditabilityHint(loaded.timezoneEditable === true)}</p>}
              <StatusBanner state={cafeState} error={cafeError} />
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
